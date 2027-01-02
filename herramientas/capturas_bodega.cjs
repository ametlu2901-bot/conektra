// tablet de bodega (demostración local, usuario de ejemplo del proyecto)
const { chromium } = require('C:/Users/ametL/GitHub-Backup/portal-empresas/node_modules/playwright');
(async()=>{const nav=await chromium.launch({executablePath:'C:/Users/ametL/AppData/Local/ms-playwright/chromium-1148/chrome-win/chrome.exe'});
 const c=await nav.newContext({viewport:{width:760,height:512},deviceScaleFactor:2,locale:'es-PA',timezoneId:'America/Panama'});const t=await c.newPage();await t.clock.setFixedTime(new Date('2027-01-05T13:10:00-05:00'));
 await t.goto('http://127.0.0.1:8127/inventario/pos/?demo',{waitUntil:'load'});await t.waitForTimeout(1500);
 await t.locator('input').nth(0).fill('rosa');await t.locator('input').nth(1).fill('demo');await t.getByRole('button',{name:'Entrar'}).click();await t.waitForTimeout(1800);
 for(const n of '135790')await t.getByRole('button',{name:n,exact:true}).click();await t.waitForTimeout(2200);await t.screenshot({path:'rev/q-pos-760.png'});
 console.log(await t.evaluate(()=>[...document.querySelectorAll('button,a')].map(b=>b.textContent.trim().slice(0,30)).filter(Boolean)));
 const r=t.getByRole('button',{name:/Recibir/}).first();if(await r.count()){await r.click();await t.waitForTimeout(1500);await t.screenshot({path:'rev/q-posx-760.png'});}
 await nav.close();})();
