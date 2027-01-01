import assert from 'node:assert/strict';
import { withBrowser, withServer } from './runtime.mjs';

await withBrowser(browser => withServer(async origin=>{
  const failures = [];
  const widths = [320,360,390,430,768,960,1280];
  const modes = ['light','dark'];
  const screens = ['expenses','incomes','loans','investments','settings','categories','plan','charts','history'];
  for (const width of widths) {
    const page = await browser.newPage({viewport:{width,height:844},isMobile:width<600,hasTouch:width<600,
      locale:'ru-RU',serviceWorkers:'block',reducedMotion:'reduce'});
    try {
      page.on('pageerror',err=>failures.push([width,err.message]));
      await page.goto(origin+'/health');
      await page.evaluate(async () => {
        const {mergeServerExpenses,mergePlanning} = await import('/storage.js');
        const id = () => crypto.randomUUID();
        const category = id();
        await mergePlanning([
          {id:'category:expense:'+category,label:'А'.repeat(100)},
          {id:'plan:2025-03:'+category,label:'Б'.repeat(100),amount:999999999999},
          {id:'profile:local:name',label:'В'.repeat(40)},
          {id:'investment:deposit:'+id(),label:'Г'.repeat(100),amount:999999999999,date:'2025-03-19'},
        ].map(row=>({...row,revision:1,isDeleted:false})));
        await mergeServerExpenses([{id:id(),revision:1,kind:'expense',amount:999999999999,category,
          date:'2025-03-19',time:'23:59',comment:'Д'.repeat(300)}]);
      });
      await page.goto(origin+'/?month=2025-03#expenses');
      await page.waitForSelector('#expenses tr',{state:'attached'});
      for (const mode of modes) {
        await page.emulateMedia({colorScheme:mode});
        await page.waitForFunction(mode=>document.documentElement.dataset.theme===mode,mode);
        for (const screen of screens) {
          await page.evaluate(screen=>location.hash=screen,screen);
          await page.waitForSelector('#'+(screen==='incomes'?'expenses':screen)+'-screen:not([hidden])');
          const overflow = await page.evaluate(()=>{
            document.querySelectorAll('.app-screen:not([hidden]) details:not(.row-menu)').forEach(d=>d.open=true);
            const targets = [document.documentElement,...document.querySelectorAll('.card,.overview,.history-scroll,main')];
            return targets.filter(el=>el.clientWidth && el.scrollWidth>el.clientWidth+1)
              .map(el=>[el.id||el.className||el.tagName,el.scrollWidth-el.clientWidth]);
          });
          if (overflow.length) failures.push([width,mode,screen,overflow]);
        }
      }
    } finally { await page.close(); }
  }
  if (failures.length) console.log(JSON.stringify(failures.slice(0,20)));
  assert.equal(failures.length,0);
  console.log('ok',browser.browserType().name(),widths.length*modes.length*screens.length,'layouts including long values');
}));
