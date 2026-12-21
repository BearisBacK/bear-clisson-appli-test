#!/usr/bin/env node
'use strict';
/*
 * Vérification hors navigateur des boucles (sessions de nuit des vacances, nuit 2).
 * Usage : node outils/verif-boucles.js [cle ...]   (sans argument : les 7 circuits)
 *
 * Pour chaque boucle :
 *  1. empreinte SHA-256 et nombre de points comparés à CIRCUITS (navigation.js) ;
 *  2. départ / arrivée (boucle fermée ?) et tronçons parcourus deux fois (allers-retours) ;
 *  3. marche GPS simulée du départ à l'arrivée (1,3 m/s, une mesure par seconde, bruit gaussien),
 *     avec la même logique que navigation.js (LoopNavigation.project / advance, sens détecté après 35 m) :
 *     mesures ambiguës, sauts de progression, saut de l'aller au retour, arrivée détectée ;
 *  4. ours : distance au tracé, attrapables en marchant (≤ 13 m + précision/2) et pendant la démo
 *     (position lue toutes les 2 s, démo à 14 m/s, soit un point tous les 28 m) ;
 *  5. gouttes de miel posées sur la boucle (même règle que mielSurBoucle de navigation.js) :
 *     toutes ramassables en marchant et pendant la démo.
 * Lecture seule : aucun fichier n'est modifié.
 */
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const ROOT=path.join(__dirname,'..');
const LN=require(path.join(ROOT,'loop-navigation.js'));
const {BEARS}=require(path.join(ROOT,'decouverte.js'));
const CLISSON_GOUTTES=require(path.join(ROOT,'miel-gouttes.js')).GOUTTES;

const nav=fs.readFileSync(path.join(ROOT,'navigation.js'),'utf8');
const block=nav.match(/const CIRCUITS=\{([\s\S]*?)\n\};/)[1];
const CIRCUITS={};
for(const m of block.matchAll(/'?([a-z-]+)'?:\{file:'([^']+)',id:'([^']+)',count:(\d+),hash:'([0-9a-f]{64})'\}/g))CIRCUITS[m[1]]={file:m[2],id:m[3],count:+m[4],hash:m[5]};

const rad=d=>d*Math.PI/180;
function metres(a,b){const p=rad(a[0]),q=rad(b[0]),dp=q-p,dl=rad(b[1]-a[1]);const h=Math.sin(dp/2)**2+Math.cos(p)*Math.cos(q)*Math.sin(dl/2)**2;return 12742017.6*Math.atan2(Math.sqrt(h),Math.sqrt(Math.max(0,1-h)));}
function atDistance(route,d){
  const {points,cumul}=route;d=Math.max(0,Math.min(route.total,d));
  let lo=0,hi=cumul.length-1;while(hi-lo>1){const mid=(lo+hi)>>1;if(cumul[mid]<=d)lo=mid;else hi=mid;}
  const seg=cumul[hi]-cumul[lo],f=seg?(d-cumul[lo])/seg:0,a=points[lo],b=points[hi];
  return [a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1])];
}
// Générateur pseudo-aléatoire reproductible (mêmes résultats à chaque lancement).
function rng(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
function gauss(r){const u=Math.max(1e-9,r()),v=r();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);}
const fmt=m=>(m/1000).toFixed(2).replace('.',',')+' km';

function overlaps(route){
  // Tronçons où le tracé repasse à moins de 15 m de lui-même, à plus de 150 m d'écart le long du tracé.
  const out=[];const step=10;let cur=null;
  for(let d=0;d<=route.total;d+=step){
    const p=atDistance(route,d);
    // Cherche un autre passage proche (hors voisinage de d).
    let other=null;
    for(let i=0;i<route.points.length-1;i++){
      const along=route.cumul[i];
      if(Math.abs(LN.delta(along,d,route.total))<150)continue;
      if(metres(route.points[i],p)<15){other=along;break;}
    }
    if(other!==null){if(!cur)cur={from:d,to:d,other};else cur.to=d;}
    else if(cur){out.push(cur);cur=null;}
  }
  if(cur)out.push(cur);
  return out.filter(o=>o.to-o.from>=20);
}

function spurs(route){
  // Petits allers-retours (épingles, détour vers un point de vue) : le tracé revient à moins de 15 m
  // de lui-même après 40 à 150 m. Un GPS médiocre peut les « couper » : la progression avance alors
  // d'un coup de la longueur du détour, puis attend que le marcheur la rattrape (aucun recul).
  const out=[];
  for(let d=0;d<=route.total;d+=10){
    const p=atDistance(route,d);let best=null;
    for(let e=d+40;e<=Math.min(route.total,d+150);e+=5){const g=metres(p,atDistance(route,e));if(g<15&&(!best||e>best))best=e;}
    if(best!==null){const last=out[out.length-1];if(last&&d<=last.to+20){last.to=Math.max(last.to,best);}else out.push({from:d,to:best});}
  }
  return out;
}

function simulateWalk(route,{sigma=3,accuracy=8,speed=1.3,seed=1,stopAtEnd=false}={}){
  const r=rng(seed);
  let matched=null,session=null,entry=null,walkedSinceAnchor=0,counted=null;
  let ambiguous=0,outside=0,maxJump=0,maxBack=0,turnJump=null,completeAt=null,fixes=0,lastTravelled=0;
  const kx=111195*Math.cos(rad(route.points[0][0]));
  const total=route.total,dt=1;
  // Le marcheur va jusqu'au bout du tracé, rejoint le premier point (si la boucle n'est pas tout à fait fermée)
  // puis refait 40 m du début : c'est ce qui se passe sur le terrain quand on revient au départ.
  const seam=route.seamGap,end=route.points[route.points.length-1],start=route.points[0];
  const walkPos=d=>{
    if(d<=total||stopAtEnd)return atDistance(route,Math.min(d,total));
    if(d<=total+seam){const f=(d-total)/seam;return [end[0]+f*(start[0]-end[0]),end[1]+f*(start[1]-end[1])];}
    return atDistance(route,d-total-seam);
  };
  const trueAlong=d=>d<=total?d:stopAtEnd?total:d<=total+seam?total:d-total-seam;
  let first=true;
  for(let t=0,d=0;d<=total+seam+40;t+=dt,d+=speed*dt){
    const truth=walkPos(d);
    const here=[truth[0]+gauss(r)*sigma/111195,truth[1]+gauss(r)*sigma/kx];
    const ts=t*1000;fixes++;
    // Parcouru depuis l'ancre (même filtre que countWalk : bruit < 4 m ignoré).
    if(counted){const m=metres(counted,here);if(m>=Math.max(4,accuracy*.5)){walkedSinceAnchor+=m;counted=here;}}else counted=here;
    const {nearest,projection}=LN.project(route,here,matched,ts,accuracy,walkedSinceAnchor);
    if(nearest.gap+accuracy>50){outside++;continue;}
    if(!projection){ambiguous++;continue;}
    if(!session){
      entry=entry||{...projection,timestamp:ts};
      const moved=LN.delta(projection.along,entry.along,total);
      if(Math.abs(moved)<35){matched={...projection,timestamp:ts};continue;}
      session=LN.advance(route,null,entry,entry.timestamp,moved>0?1:-1);
    }
    const before=session.travelled;
    session=LN.advance(route,session,projection,ts);walkedSinceAnchor=0;
    matched={...projection,timestamp:ts};
    // Le premier pas compté après la détection du sens (≈ 35 m d'un coup) est normal : on ne le compte pas comme saut.
    const jump=first?0:session.travelled-before;first=false;
    if(jump>maxJump)maxJump=jump;
    if(-jump>maxBack)maxBack=-jump;
    // Saut de l'aller au retour : la projection s'éloigne nettement de la vraie position le long du tracé.
    const err=Math.abs(LN.delta(projection.along,trueAlong(d),total));
    if(err>60&&(!turnJump||err>turnJump.err))turnJump={err,at:trueAlong(d)};
    if(session.complete&&completeAt===null)completeAt=d;
    lastTravelled=session.travelled;
  }
  return {fixes,ambiguous,outside,maxJump,maxBack,turnJump,completeAt,lastTravelled,direction:session?.direction??0};
}

function demoSamples(route,phase){const out=[];for(let d=phase;d<=route.total;d+=28)out.push(atDistance(route,d));out.push(atDistance(route,route.total));return out;}
function minGap(route,p){return LN.project(route,p,null,0,5).nearest.gap;}

function mielSurBoucle(route,key){
  if(key==='clisson')return CLISSON_GOUTTES.map(g=>[g[0],g[1]]);
  const out=[];
  for(let d=15;d<route.total;d+=30)out.push(atDistance(route,d));
  for(let d=6;d<route.total;d+=12){const p=atDistance(route,d);if(BEARS.some(b=>metres(p,[b.latitude,b.longitude])<50))out.push(p);}
  return out;
}

const keys=process.argv.slice(2).length?process.argv.slice(2):Object.keys(CIRCUITS);
let problems=0;
for(const key of keys){
  const c=CIRCUITS[key];if(!c){console.log(`\n## ${key} : clé inconnue`);problems++;continue;}
  const bytes=fs.readFileSync(path.join(ROOT,c.file));
  const hash=crypto.createHash('sha256').update(bytes).digest('hex');
  const data=JSON.parse(bytes);
  const pts=data.points.map(p=>[p[0],p[1]]);
  const route=LN.prepare(pts);
  console.log(`\n## ${key} — ${data.parcours?.titre||''}`);
  const okId=hash===c.hash&&pts.length===c.count&&data.parcours?.id===c.id;
  if(!okId)problems++;
  console.log(`- empreinte/points/id : ${okId?'OK':'DIFFÉRENT'} (${pts.length} points, ${fmt(route.total)})`);
  console.log(`- départ ↔ arrivée : ${route.seamGap.toFixed(1)} m${route.seamGap>30?' ⚠ pas une boucle fermée':''}`);
  const ov=overlaps(route);
  console.log(`- tronçons parcourus deux fois : ${ov.length?ov.map(o=>`${fmt(o.from)}–${fmt(o.to)} (repassé vers ${fmt(o.other)})`).join(' ; '):'aucun'}`);
  const sp=spurs(route);
  console.log(`- petits allers-retours (40 à 150 m) : ${sp.length?sp.map(o=>`${fmt(o.from)}–${fmt(o.to)}`).join(' ; '):'aucun'}`);
  for(const [label,opt] of [['GPS bon (σ 3 m, précision 8 m)',{sigma:3,accuracy:8,seed:1}],['GPS moyen (σ 7 m, précision 15 m)',{sigma:7,accuracy:15,seed:2}]]){
    const s=simulateWalk(route,opt);
    const bad=s.completeAt===null||s.turnJump||s.maxJump>60;
    // Un écart passager dans un petit aller-retour (voir spurs) n'est pas un saut de l'aller au retour.
    const inSpur=s.turnJump&&sp.some(o=>s.turnJump.at>=o.from-20&&s.turnJump.at<=o.to+20);
    if(inSpur){s.spurSkip=s.turnJump;s.turnJump=null;}
    if(bad&&!(inSpur&&s.completeAt!==null&&s.maxJump<=60))problems++;
    console.log(`- marche simulée, ${label} : ${s.fixes} mesures, ${s.ambiguous} ambiguës, ${s.outside} hors trace ; sens ${s.direction>0?'de la flèche':s.direction<0?'CONTRAIRE':'non détecté'} ; plus grand saut +${s.maxJump.toFixed(1)} m / −${s.maxBack.toFixed(1)} m ; `+
      `saut aller→retour : ${s.spurSkip?`non (petit aller-retour coupé : avance passagère de ${Math.round(s.spurSkip.err)} m vers ${fmt(s.spurSkip.at)})`:s.turnJump?`OUI (écart ${Math.round(s.turnJump.err)} m vers ${fmt(s.turnJump.at)})`:'non'} ; arrivée : ${s.completeAt!==null?'détectée':'NON détectée'} (parcouru ${fmt(s.lastTravelled)})`);
  }
  // Arrêt pile sur le dernier point du tracé (sans rejoindre le premier) : l'arrivée doit quand même être fêtée.
  let stops=0;const N=10;
  for(let seed=11;seed<11+N;seed++)if(simulateWalk(route,{sigma:3,accuracy:8,seed,stopAtEnd:true}).completeAt!==null)stops++;
  if(stops<N*0.7)problems++;
  console.log(`- arrivée fêtée en s'arrêtant sur le dernier point : ${stops}/${N} marches simulées${stops<N*0.7?' ⚠':''}`);
  // Ours proches du tracé (≤ 60 m : rayon du mode secours).
  const near=BEARS.map(b=>({b,gap:minGap(route,[b.latitude,b.longitude])})).filter(x=>x.gap<=60).sort((a,b)=>a.gap-b.gap);
  const walkOk=x=>x.gap<=13+8/2;
  const demoPhases=[0,7,14,21];
  const demoOk=x=>demoPhases.every(ph=>demoSamples(route,ph).some(p=>metres(p,[x.b.latitude,x.b.longitude])<=13+5/2));
  const lines=near.map(x=>`${x.b.nom} ${x.gap.toFixed(0)} m${walkOk(x)?'':' (hors portée en marchant)'}${walkOk(x)&&!demoOk(x)?' (peut être manqué en démo)':''}`);
  console.log(`- ours à ≤ 60 m du tracé : ${near.length}${near.length?' — '+lines.join(', '):''}`);
  console.log(`  attrapables en marchant (GPS précis à 8 m) : ${near.filter(walkOk).length} ; sûrs en démo : ${near.filter(demoOk).length}`);
  const drops=mielSurBoucle(route,key);
  const dropWalk=drops.filter(p=>minGap(route,p)+8/2<=25).length;
  const dropDemo=drops.filter(p=>demoPhases.every(ph=>demoSamples(route,ph).some(q=>metres(q,p)+5/2<=25))).length;
  if(dropWalk<drops.length||dropDemo<drops.length)problems++;
  console.log(`- miel : ${drops.length} gouttes ; ramassables en marchant ${dropWalk}, en démo ${dropDemo}`);
}
console.log(`\n${problems?problems+' point(s) à regarder':'Aucun problème détecté'}.`);
process.exitCode=problems?1:0;
