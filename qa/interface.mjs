// Each case uses a new browser context, an in-memory server, and synthetic rows only.
import assert from 'node:assert/strict';
import { withBrowser, withServer } from './runtime.mjs';
import { checks } from './checks.mjs';

async function seed() {
  const {mergeServerExpenses,mergePlanning} = await import('/storage.js');
  const id = () => crypto.randomUUID();
  await mergeServerExpenses(Array.from({length:45},(_,i) => ({
    id:id(), revision:1, kind:i>=43 ? 'income' : 'expense',
    amount:i>=43 ? 5000000 : i===42 ? 9133700 : 15000 + (i%10)*1000,
    date:'2026-11-0'+(i<3 ? 6 : (i%5)+1), time:'10:00',
    category:i>=43 ? 'salary' : i<11 ? 'dining' : i===42 ? 'home' : 'groceries',
    subcategory:i<11 ? 'cafe' : null,
    comment:i<11 ? 'кофе' : null,
  })));
  await mergePlanning([
    {id:'expected:2026-11:'+id(),label:'Пример',amount:9000000},
    {id:'plan:2026-11:groceries',label:'Еда',amount:2000000},
    {id:'plan:2026-11:home',label:'Дом',amount:8100000},
  ].map(row=>({...row,revision:1,isDeleted:false})));
}

function installHelpers() {
  const $ = q=>document.querySelector(q);
  const $$ = q=>Array.from(document.querySelectorAll(q));
  const style = q=>getComputedStyle($(q));
  const vis = q=>!!$(q)?.getClientRects().length;
  const click = q=>$(q).click();
  const attr = (q,k)=>$(q).getAttribute(k);
  const txt = q=>$(q).textContent.trim();
  const enter = (q,value,event='input')=>{
    const input = $(q);
    input.value = value;
    input.dispatchEvent(new Event(event,{bubbles:true}));
  };
  const wait = async f=>{
    for (let i=0;i<100;i++) {
      if(f()) return;
      await new Promise(resolve=>setTimeout(resolve,25));
    }
    throw new Error('Unmet condition '+f);
  };
  window.qa = {$,$$,style,vis,click,attr,txt,enter,wait};
}

let failures = 0;
const selected = process.argv.slice(2).map(Number);
await withBrowser(async browser=>{
  for (const [n,screen,width,run] of checks) {
    if (selected.length && !selected.includes(n)) continue;
    try {
      await withServer(async origin=>{
        const page = await browser.newPage({viewport:{width,height:844},locale:'ru-RU',
          serviceWorkers:'block',reducedMotion:'reduce',colorScheme:'light'});
        const errors = [];
        page.on('pageerror', err=>errors.push(err.message));
        try {
          await page.goto(origin+'/health');
          await page.evaluate(seed);
          await page.goto(origin+'/?month=2026-11#'+screen);
          await page.waitForFunction(()=>document.querySelectorAll('#expenses tr').length===45 &&
            !document.querySelector('#save').disabled,undefined,{timeout:4000});
          await page.evaluate(installHelpers);
          assert.equal(await page.evaluate(run),true);
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1),'viewport overflow');
          assert.deepEqual(errors,[]);
        } finally { await page.close(); }
      });
      console.log('ok',n,screen,width);
    } catch (error) {
      failures++;
      console.error('FAIL',n,screen,error.message.slice(0,320));
    }
  }
});
if (failures) process.exitCode = 1;
