// capturas reales del inicio (demostraciones, hora fija): node real3.cjs
const { chromium } = require('C:/Users/ametL/GitHub-Backup/portal-empresas/node_modules/playwright');
const D='2027-01-05T13:10:00-05:00',N='2027-01-05T22:42:00-05:00';
const L=[['dia-pc','inventario/?demo','',1120,681,0,D],['dia-tb','app/#demo','#/conversaciones',480,636,0,D],['noche-pc','app/#demo','#/conversaciones',1120,681,1,N],['noche-tb','inventario/?demo','',480,636,1,N]];
(async()=>{const nav=await chromium.launch({executablePath:'C:/Users/ametL/AppData/Local/ms-playwright/chromium-1148/chrome-win/chrome.exe'});
 await Promise.all(L.map(async([n,u,ir,w,h,osc,t])=>{const c=await nav.newContext({viewport:{width:w,height:h},deviceScaleFactor:2,timezoneId:'America/Panama',locale:'es-PA'});const p=await c.newPage();await p.clock.setFixedTime(new Date(t));
  await p.goto('http://127.0.0.1:8127/'+u,{waitUntil:'load'});await p.waitForTimeout(2500);
  if(osc)await p.evaluate(()=>document.querySelector('[data-apariencia=carbon]')?.click());
  if(ir)await p.evaluate(i=>{location.hash=i},ir);await p.waitForTimeout(1300);
  // fuera los avisos de «demostración»: el resto queda tal cual
  const q=await p.evaluate(()=>{const r=[];for(const e of document.querySelectorAll('button,a')){if(!/^(Conectar|Volver al sitio)$/.test(e.textContent.trim())||!e.getBoundingClientRect().width)continue;let k=e;while(k.parentElement&&k.parentElement.getBoundingClientRect().height<95)k=k.parentElement;r.push(k.className+'|'+k.textContent.trim().slice(0,60));k.style.display='none';}return r;});
  await p.waitForTimeout(600);await p.screenshot({path:`rev/r-${n}.png`});console.log(n,q,await p.evaluate(()=>document.documentElement.dataset.noche+' '+document.documentElement.dataset.tema));}));
 await nav.close();})();
