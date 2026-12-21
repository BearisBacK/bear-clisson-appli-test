// Vacances nuit 4 · Contrôle UX de l'accueil sur petit écran (375×667 et 375×812 par défaut), Chrome sans écran.
// Usage : python3 -m http.server 8765 --bind 127.0.0.1 (dans le dossier de l'appli), puis node outils/ux-accueil.js [dossier-captures]
// Mesure : débordement horizontal, cibles tactiles < 44 px, textes < 12 px, éléments coupés ; captures (intro, accueil). Ne modifie aucun fichier.
const {chromium}=require('playwright');
const out=process.argv[2]||null;
const BASE='http://127.0.0.1:8765/';
const sizes=[[375,667],[375,812],[320,568]];
(async()=>{
  const browser=await chromium.launch({...(require('fs').existsSync('/usr/bin/google-chrome')?{executablePath:'/usr/bin/google-chrome'}:{}),args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
  for(const [w,h] of sizes){
    for(const first of [true,false]){
      const ctx=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,hasTouch:true,isMobile:true,serviceWorkers:'block'});
      await ctx.route(/openfreemap|tile/i,r=>r.abort());
      if(!first)await ctx.addInitScript(()=>{try{sessionStorage.setItem('bear-intro-vu','1');}catch{}});
      const page=await ctx.newPage();const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.goto(BASE);
      if(out&&first){await page.waitForTimeout(600);await page.screenshot({path:`${out}/intro-${w}x${h}.png`});}
      await page.waitForFunction(()=>!document.getElementById('try-demo').disabled,null,{timeout:30000});
      await page.waitForTimeout(first?9000:800);
      const r=await page.evaluate(()=>{
        const W=document.getElementById('welcome');const vw=innerWidth;
        const intro=document.getElementById('intro');
        const vis=e=>{const s=getComputedStyle(e);const b=e.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&b.width>0&&b.height>0&&!e.closest('[hidden]');};
        const small=[],tiny=[],wide=[];
        for(const e of W.querySelectorAll('button,a,select,input,[role=button]')){if(!vis(e))continue;const b=e.getBoundingClientRect();if(b.height<44||b.width<44)small.push(`${e.id||e.className||e.tagName} ${Math.round(b.width)}×${Math.round(b.height)}`);}
        for(const e of W.querySelectorAll('*')){if(!vis(e)||!e.childNodes.length)continue;const txt=[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());if(!txt)continue;const fs=parseFloat(getComputedStyle(e).fontSize);if(fs<12)tiny.push(`${e.id||e.className||e.tagName}:${fs}px «${e.textContent.trim().slice(0,30)}»`);
          const b=e.getBoundingClientRect();if(!e.closest('.circuit-cards-list')&&(b.right>vw+1||b.left<-1))wide.push(`${e.id||e.className||e.tagName} ${Math.round(b.left)}→${Math.round(b.right)}`);}
        const pos=id=>{const e=document.getElementById(id);if(!e)return null;const b=e.getBoundingClientRect();return {top:Math.round(b.top+W.scrollTop),h:Math.round(b.height)};};
        return {introVisible:intro&&vis(intro)&&getComputedStyle(intro).opacity!=='0',scrollW:W.scrollWidth,clientW:W.clientWidth,docScrollW:document.documentElement.scrollWidth,
          welcomeH:W.scrollHeight,viewH:innerHeight,enter:pos('enter'),cards:pos('circuit-cards'),demo:pos('try-demo'),
          cardW:Math.round(document.querySelector('.circuit-card')?.getBoundingClientRect().width||0),
          small:[...new Set(small)],tiny:[...new Set(tiny)].slice(0,25),wide:[...new Set(wide)].slice(0,15)};
      });
      console.log(JSON.stringify({size:`${w}x${h}`,premierLancement:first,...r,errors}));
      if(out){
        await page.screenshot({path:`${out}/accueil-${w}x${h}${first?'-premier':''}.png`});
        await page.screenshot({path:`${out}/accueil-${w}x${h}${first?'-premier':''}-complet.png`,fullPage:false,clip:undefined});
        const W=await page.$('#welcome');
        await page.evaluate(()=>{const W=document.getElementById('welcome');W.scrollTop=document.getElementById('circuit-cards').offsetTop-60;});
        await page.screenshot({path:`${out}/cartes-${w}x${h}${first?'-premier':''}.png`});
      }
      await ctx.close();
    }
  }
  await browser.close();
})();
