const { chromium } = require('C:/Users/ametL/GitHub-Backup/portal-empresas/node_modules/playwright');
const D='2027-01-05T13:10:00-05:00';
const L=[['chats','app/#demo','#/conversaciones'],['cobros','app/#demo','#/cobros'],['productos','inventario/?demo','#productos']];
(async()=>{const nav=await chromium.launch({executablePath:'C:/Users/ametL/AppData/Local/ms-playwright/chromium-1148/chrome-win/chrome.exe'});
 await Promise.all(L.map(async([n,u,ir])=>{const c=await nav.newContext({viewport:{width:430,height:570},deviceScaleFactor:2,timezoneId:'America/Panama',locale:'es-PA'});const p=await c.newPage();await p.clock.setFixedTime(new Date(D));
  await p.goto('http://127.0.0.1:8127/'+u,{waitUntil:'load'});await p.waitForTimeout(2500);await p.evaluate(i=>{location.hash=i},ir);await p.waitForTimeout(1300);
  await p.evaluate(()=>{for(const e of document.querySelectorAll('.demo-banda'))e.style.display='none';});if(n==='productos')await p.evaluate(()=>{const e=[...document.querySelectorAll('body *')].filter(x=>x.children.length===0&&x.textContent.trim()==='Caja mediana'&&x.getBoundingClientRect().width)[0];const y=e.getBoundingClientRect().top-150;let k=e;while(k&&!(k.scrollHeight>k.clientHeight+20&&/auto|scroll/.test(getComputedStyle(k).overflowY)))k=k.parentElement;(k||document.scrollingElement).scrollBy(0,y);});await p.waitForTimeout(500);await p.screenshot({path:`rev/q-${n}.png`});console.log(n,await p.evaluate(()=>location.hash));}));
 await nav.close();})();
