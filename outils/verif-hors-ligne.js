// Vérification du hors ligne dans Chrome sans écran (390×844), service worker ACTIF.
// 1. Relève tous les fichiers locaux demandés par l'appli (accueil, chaque circuit, démo, carnet, pages annexes)
//    et signale ceux qui manquent dans SHELL (sw.js), ainsi que les entrées de SHELL introuvables.
// 2. Installe le cache, coupe le réseau, recharge chaque circuit : la trace doit se charger, « Voir le parcours »
//    doit lancer la démo, aucune image locale cassée, aucune erreur JS.
// Usage : python3 -m http.server 8765 --bind 127.0.0.1 (dans le dossier de l'appli), puis node outils/verif-hors-ligne.js
// Ne modifie aucun fichier.
const {chromium}=require('playwright');
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..');
const BASE='http://127.0.0.1:8765/';
const sw=fs.readFileSync(path.join(ROOT,'sw.js'),'utf8');
const SHELL=eval(sw.match(/const SHELL=(\[[\s\S]*?\]);/)[1]);
const shellPaths=new Set(SHELL.map(p=>new URL(p,BASE).pathname));
const nav=fs.readFileSync(path.join(ROOT,'navigation.js'),'utf8');
const KEYS=[...nav.matchAll(/^\s*'?([a-z-]+)'?\s*:\s*\{\s*file\s*:/gm)].map(m=>m[1]);
(async()=>{
  let fail=0;const out=[];
  // Entrées de SHELL qui n'existent pas sur le disque (addAll échouerait : aucun cache du tout).
  for(const p of shellPaths){const f=p==='/'?'index.html':p.slice(1);if(!fs.existsSync(path.join(ROOT,f))){fail++;out.push('SHELL introuvable : '+p);}}
  const browser=await chromium.launch({...(fs.existsSync('/usr/bin/google-chrome')?{executablePath:'/usr/bin/google-chrome'}:{}),args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
  const ctx=await browser.newContext({viewport:{width:390,height:844}});
  await ctx.route(/openfreemap|tile/i,r=>r.abort());
  const seen=new Set();
  ctx.on('request',r=>{const u=new URL(r.url());if(u.origin+'/'===BASE&&!u.search)seen.add(u.pathname);});
  const errors=[];
  const page=await ctx.newPage();
  page.on('pageerror',e=>errors.push('pageerror: '+e.message));
  page.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|net::ERR|AJAXError|openfreemap/i.test(m.text()))errors.push('console: '+m.text());});
  // Passage en ligne : chaque circuit, démo quelques secondes, carnet, pages annexes.
  for(const key of KEYS){
    await page.goto(BASE);await page.evaluate(k=>{localStorage.clear();localStorage.setItem('bear-circuit-v1',k);},key);
    await page.reload();await page.waitForFunction(()=>!document.getElementById('try-demo').disabled,null,{timeout:30000});
  }
  await page.click('#try-demo');await page.waitForTimeout(6000);
  for(const p of ['timeline.html','carnet.html','aventures.html']){await page.goto(BASE+p);await page.waitForTimeout(1500);}
  await page.goto(BASE);
  const ready=await page.evaluate(async()=>{const r=await navigator.serviceWorker.ready;return !!r.active;});
  await page.waitForTimeout(3000);
  const missing=[...seen].filter(p=>!shellPaths.has(p)&&!/^\/(outils|gpx-a-integrer)\//.test(p)&&p!=='/sw.js'&&p!=='/favicon.ico');
  for(const p of missing){fail++;out.push('demandé par l\'appli mais absent de SHELL : '+p);}
  const status=await page.evaluate(()=>document.getElementById('offline-status')?.textContent||'');
  out.push('service worker actif : '+ready+' · '+status);
  // Hors ligne.
  await ctx.setOffline(true);
  for(const key of KEYS){
    const r={key};
    try{
      await page.evaluate(k=>{localStorage.clear();localStorage.setItem('bear-circuit-v1',k);},key);
      await page.reload();
      await page.waitForFunction(()=>!document.getElementById('try-demo').disabled,null,{timeout:20000});
      r.total=await page.evaluate(()=>document.getElementById('total').textContent);
      r.carte=await page.evaluate(()=>document.querySelector('.circuit-card.is-current h4')?.textContent);
      r.imagesCassees=await page.evaluate(()=>[...document.images].filter(i=>i.src.startsWith(location.origin)&&i.complete&&i.naturalWidth===0).map(i=>new URL(i.src).pathname));
      await page.click('#try-demo');await page.waitForTimeout(4000);
      r.demo=await page.evaluate(()=>document.getElementById('demo-banner')?.textContent||'');
      r.parcouru=await page.evaluate(()=>document.getElementById('metres-walked')?.textContent);
      r.ok=/DÉMONSTRATION/i.test(r.demo)&&r.imagesCassees.length===0;
    }catch(e){r.ok=false;r.erreur=e.message.split('\n')[0];}
    if(!r.ok)fail++;out.push(JSON.stringify(r));
  }
  for(const p of ['timeline.html','carnet.html','aventures.html']){
    const resp=await page.goto(BASE+p).catch(e=>null);const ok=!!resp&&resp.ok();if(!ok)fail++;out.push('hors ligne '+p+' : '+(ok?'OK':'ÉCHEC'));
  }
  if(errors.length){fail++;out.push('erreurs JS : '+JSON.stringify([...new Set(errors)]));}
  console.log(out.join('\n'));console.log(fail?'ÉCHECS : '+fail:'TOUT OK');
  await browser.close();process.exitCode=fail?1:0;
})();
