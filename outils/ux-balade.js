// Vacances nuit 5 · Contrôle UX pendant la balade sur petit écran (375×667 et 375×812 par défaut), Chrome sans écran.
// Usage : python3 -m http.server 8765 --bind 127.0.0.1 (dans le dossier de l'appli), puis node outils/ux-balade.js [dossier-captures]
// Écrans : carte pendant la démo, carnet (chaque onglet), spots photo, pause, confirmation, reprise et fin de balade.
// Mesure : débordement horizontal, cibles tactiles < 44 px, textes < 12 px, éléments sortis de l'écran, chevauchements
// des commandes fixes de la carte. Ne modifie aucun fichier (stockage du navigateur jetable).
const {chromium}=require('playwright');
const out=process.argv[2]||null;
const BASE='http://127.0.0.1:8765/';
const sizes=(process.env.SIZES||'375x667,375x812').split(',').map(s=>s.split('x').map(Number));
function measure(rootSel){
  const root=document.querySelector(rootSel)||document.body;const vw=innerWidth,vh=innerHeight;
  const vis=e=>{const s=getComputedStyle(e);const b=e.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&+s.opacity!==0&&b.width>0&&b.height>0&&!e.closest('[hidden]')&&!e.closest('dialog:not([open])');};
  const name=e=>(e.id?'#'+e.id:(e.className&&typeof e.className==='string'?'.'+e.className.split(' ')[0]:e.tagName))+(e.textContent?` «${e.textContent.trim().replace(/\s+/g,' ').slice(0,24)}»`:'');
  const small=[],tiny=[],wide=[];
  for(const e of root.querySelectorAll('button,a,select,input,textarea,summary,label.photo-picker,[role=button],[role=tab]')){if(!vis(e))continue;const b=e.getBoundingClientRect();if(b.height<44||b.width<44)small.push(`${name(e)} ${Math.round(b.width)}×${Math.round(b.height)}`);}
  for(const e of root.querySelectorAll('*')){if(!vis(e))continue;const txt=[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());if(!txt)continue;
    const fs=parseFloat(getComputedStyle(e).fontSize);if(fs<12)tiny.push(`${name(e)} ${fs}px`);
    const b=e.getBoundingClientRect();if(b.right>vw+1||b.left<-1)wide.push(`${name(e)} ${Math.round(b.left)}→${Math.round(b.right)}`);}
  return {docScrollW:document.documentElement.scrollWidth,vw,vh,small:[...new Set(small)].slice(0,30),tiny:[...new Set(tiny)].slice(0,30),wide:[...new Set(wide)].slice(0,15)};
}
function mapLayout(){
  const ids=['miel-hud','home','settings-open','demo-banner','guidance','zoom-in','zoom-out','fit','center','full-route','places-toggle','next-repere','metres-walked','pause-open','metres-left','decouverte-toast'];
  const r={};const vis=e=>{const s=getComputedStyle(e);const b=e.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&b.width>0&&b.height>0&&!e.closest('[hidden]');};
  for(const id of ids){const e=document.getElementById(id);if(!e||!vis(e))continue;const b=e.getBoundingClientRect();r[id]={x:Math.round(b.left),y:Math.round(b.top),w:Math.round(b.width),h:Math.round(b.height),fs:parseFloat(getComputedStyle(e).fontSize)};}
  for(const sel of ['.map-header','.instruction','.metres-strip','.app-nav','.dashboard','.map-area','.map-status']){const e=document.querySelector(sel);if(!e||!vis(e))continue;const b=e.getBoundingClientRect();r[sel]={x:Math.round(b.left),y:Math.round(b.top),w:Math.round(b.width),h:Math.round(b.height)};}
  // Chevauchements entre commandes tactiles fixes.
  const touch=['miel-hud','home','settings-open','zoom-in','zoom-out','fit','center','full-route','places-toggle','pause-open','.app-nav','.metres-strip','next-repere'];
  const over=[];const box=k=>r[k]||null;
  for(let i=0;i<touch.length;i++)for(let j=i+1;j<touch.length;j++){const a=box(touch[i]),b=box(touch[j]);if(!a||!b)continue;
    if(touch[i]==='.metres-strip'&&touch[j]==='pause-open'||touch[i]==='pause-open'&&touch[j]==='.metres-strip')continue;
    const ox=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x),oy=Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y);if(ox>2&&oy>2)over.push(`${touch[i]} ∩ ${touch[j]} (${ox}×${oy})`);}
  // Élément réellement visible au centre de chaque commande (recouvert par un autre ?).
  const hidden=[];for(const id of ['demo-banner','off-alert','zoom-in','zoom-out','center','pause-open','metres-left','metres-walked']){const e=document.getElementById(id);if(!e||!vis(e))continue;const b=e.getBoundingClientRect();const t=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);
    if(t&&!e.contains(t)&&!t.contains(e))hidden.push(`#${id} sous ${t.id?'#'+t.id:(typeof t.className==='string'&&t.className?'.'+t.className.split(' ')[0]:t.tagName)}`);}
  r.caches=hidden;
  r.chevauchements=over;r.bodyClass=document.body.className;
  return r;
}
(async()=>{
  const browser=await chromium.launch({...(require('fs').existsSync('/usr/bin/google-chrome')?{executablePath:'/usr/bin/google-chrome'}:{}),args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
  let errorsTotal=0;
  for(const [w,h] of sizes){
    const tag=`${w}x${h}`;
    const ctx=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,hasTouch:true,isMobile:true,serviceWorkers:'block'});
    await ctx.route(/openfreemap|tile/i,r=>r.abort());
    await ctx.addInitScript(()=>{try{sessionStorage.setItem('bear-intro-vu','1');if(!localStorage.getItem('__init')){localStorage.clear();localStorage.setItem('__init','1');localStorage.setItem('bear-circuit-v1','garenne');}}catch{}});
    const page=await ctx.newPage();const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|net::ERR|AJAXError|openfreemap/i.test(m.text()))errors.push('console: '+m.text());});
    // Clic par script (le test continue même si un élément recouvre le bouton) + contrôle de recouvrement au point touché.
    const covered=[];
    const tap=async sel=>{const who=await page.$eval(sel,e=>{const b=e.getBoundingClientRect();const t=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);return !t||e.contains(t)?null:(t.id?'#'+t.id:(typeof t.className==='string'&&t.className?'.'+t.className.split(' ')[0]:t.tagName));});
      if(who)covered.push(`${sel} recouvert par ${who}`);await page.$eval(sel,e=>e.click());};
    const shot=async n=>{if(out)await page.screenshot({path:`${out}/${n}-${tag}.png`});};
    const log=(ecran,data)=>console.log(JSON.stringify({taille:tag,ecran,...data}));
    await page.goto(BASE);
    await page.waitForFunction(()=>!document.getElementById('try-demo').disabled,null,{timeout:30000});
    // 1. Carte pendant la démo.
    await tap('#try-demo');await page.waitForTimeout(9000);
    log('carte-demo',{...await page.evaluate(mapLayout),...await page.evaluate(measure,'body')});await shot('carte-demo');
    // 2. Pause (en démo, la pause fige aussi le promeneur).
    await tap('#pause-open');await page.waitForTimeout(500);
    log('pause',await page.evaluate(measure,'#pause-sheet'));await shot('pause');
    // 3. Carnet depuis la pause, chaque onglet.
    await tap('#pause-carnet');await page.waitForTimeout(800);
    const tabs=await page.$$eval('#rallye [role=tab]',t=>t.map(e=>e.id).filter(Boolean));
    for(const t of tabs){await tap('#'+t);await page.waitForTimeout(300);
      log('carnet-'+t,{...await page.evaluate(measure,'#rallye'),dialog:await page.evaluate(()=>{const b=document.getElementById('rallye').getBoundingClientRect();return {x:Math.round(b.left),y:Math.round(b.top),w:Math.round(b.width),h:Math.round(b.height)};})});await shot('carnet-'+t);}
    await tap('#rallye-close');await page.waitForTimeout(400);
    // 4. Spots photo.
    if(await page.isVisible('#spots-open')){await tap('#spots-open');await page.waitForTimeout(600);}
    else await page.evaluate(()=>document.getElementById('spots').showModal());
    log('spots',await page.evaluate(measure,'#spots'));await shot('spots');
    await page.evaluate(()=>document.getElementById('spots').close());
    // 5. Confirmation de fin (sans valider : OUI recharge la page).
    await tap('#pause-open');await page.waitForTimeout(300);await tap('#pause-end');await page.waitForTimeout(300);
    log('confirmer-fin',await page.evaluate(measure,'#confirm-end-sheet'));await shot('confirmer-fin');
    await tap('#confirm-end-no');await page.waitForTimeout(300);await page.evaluate(()=>document.getElementById('pause-sheet').close());
    // 6. Balade en cours trouvée à l'ouverture, puis TERMINER → écran de fin.
    await page.evaluate(()=>{const now=Date.now();localStorage.setItem('bear-balade-v1',JSON.stringify({id:'balade-test-ux',startedAt:now-3600e3,walked:2437,track:[[47.0868,-1.2779,now-3600e3]],loop:null,updatedAt:now}));});
    await page.reload();await page.waitForTimeout(2500);
    const resumeOpen=await page.evaluate(()=>document.getElementById('resume-sheet').open);
    if(resumeOpen){log('reprise',await page.evaluate(measure,'#resume-sheet'));await shot('reprise');
      await tap('#resume-finish');await page.waitForTimeout(600);
      log('fin',{...await page.evaluate(measure,'#end-sheet'),texte:await page.textContent('#end-summary')});await shot('fin');}
    else log('reprise',{absent:true});
    log('erreurs',{errors,recouvrements:covered});errorsTotal+=errors.length;
    await ctx.close();
  }
  await browser.close();process.exitCode=errorsTotal?1:0;
})();
