// Démo complète du départ à l’arrivée dans Chrome sans écran, horloge accélérée (Playwright clock), 390×844.
// Usage : python3 -m http.server 8765 --bind 127.0.0.1 (dans le dossier de l’appli), puis node outils/demo-complete.js cle...
// Lent : environ 2 s réelles par seconde de démo (8,5 km ≈ 20 min). Ne modifie aucun fichier.
const {chromium}=require('playwright');
const keys=process.argv.slice(2);
const BASE='http://127.0.0.1:8765/';
(async()=>{
  const browser=await chromium.launch({...(require('fs').existsSync('/usr/bin/google-chrome')?{executablePath:'/usr/bin/google-chrome'}:{}),args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
  let fail=0;
  for(const key of keys){
    const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
    await ctx.route(/openfreemap|tile/i,r=>r.abort());
    await ctx.addInitScript(k=>{
      try{if(!localStorage.getItem('__init')){localStorage.clear();localStorage.setItem('__init','1');localStorage.setItem('bear-circuit-v1',k);}}catch{}
      window.__ready=new Set();window.__places=new Set();
      document.addEventListener('DOMContentLoaded',()=>{
        new MutationObserver(ms=>{for(const m of ms){const t=m.target;if(!t.getAttribute)continue;const a=t.getAttribute('aria-label')||'';
          const mm=a.match(/^(.*) est là ! Touche pour l’attraper$/);if(mm)window.__ready.add(mm[1]);}})
          .observe(document.body,{subtree:true,attributes:true,attributeFilter:['aria-label'],childList:true});
      });
    },key);
    const page=await ctx.newPage();
    const errors=[];
    page.on('pageerror',e=>errors.push('pageerror: '+e.message));
    page.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|net::ERR|AJAXError|openfreemap/i.test(m.text()))errors.push('console: '+m.text());});
    await page.clock.install();
    await page.goto(BASE);
    await page.waitForFunction(()=>!document.getElementById('try-demo').disabled,null,{timeout:30000});
    const info=await page.evaluate(()=>({total:document.getElementById('total').textContent,cur:document.querySelector('.circuit-card.is-current h4')?.textContent,hud:document.getElementById('miel-hud')?.textContent}));
    await page.click('#try-demo');
    const t0=Date.now();
    let banner='',steps=0,mid=null;
    while(steps<2000){
      await page.clock.runFor(5000);steps++;
      banner=await page.evaluate(()=>document.getElementById('demo-banner').textContent);
      if(steps===20)mid=await page.evaluate(()=>({left:document.getElementById('metres-left').textContent,walked:document.getElementById('metres-walked').textContent}));
      if(/TERMIN/.test(banner))break;
    }
    await page.clock.runFor(4000);
    const end=await page.evaluate(k=>{
      let ids=[];try{ids=JSON.parse(localStorage.getItem('bear-miel-v2')||'{}').ids||[];}catch{}
      return {left:document.getElementById('metres-left').textContent,walked:document.getElementById('metres-walked').textContent,
        hud:document.getElementById('miel-hud')?.textContent,picked:ids.filter(i=>k==='clisson'?/^miel-\d{3}$/.test(i):i.startsWith('miel-'+k+'-')).length,
ready:[...window.__ready],status:document.getElementById('status')?.textContent};
    },key);
    const ok=/TERMIN/.test(banner)&&errors.length===0;if(!ok)fail++;
    console.log(JSON.stringify({key,ok,carte:info.cur,total:info.total,mielDebut:info.hud,demoSimulee:steps*5+'s',realMs:Date.now()-t0,banner,mid,end,errors},null,1));
    await ctx.close();
  }
  await browser.close();process.exitCode=fail?1:0;
})();
