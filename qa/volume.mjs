import assert from 'node:assert/strict';
import { withBrowser, withServer } from './runtime.mjs';

// A local rendering measurement, not a Core Web Vitals score.
await withBrowser(browser => withServer(async origin => {
  const page = await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block',locale:'ru-RU'});
  try {
    await page.goto(origin+'/health');
    await page.evaluate(async () => {
      const {mergeServerExpenses} = await import('/storage.js');
      await mergeServerExpenses(Array.from({length:3000},(_,i) => ({
        id:crypto.randomUUID(), revision:1, kind:'expense',
        amount:(100+i)*100, date:'2026-10-'+String(1+i%30).padStart(2,'0'), time:'11:05',
        category:'groceries', subcategory:'market', comment:i%2 ? 'Яблоки' : 'Груши',
      })));
    });
    await page.goto(origin+'/#history');
    await page.waitForSelector('#expenses tr');
    const result = await page.evaluate(async () => {
      const rows = ()=>document.querySelectorAll('#expenses tr').length;
      const before = rows();
      const durations = [];
      const field = document.getElementById('search');
      for (let i=0;i<11;i++) {
        await new Promise(resolve=>requestAnimationFrame(resolve));
        field.value = i%2 ? 'груши' : 'яблоки';
        const start = performance.now();
        field.dispatchEvent(new Event('input',{bubbles:true}));
        document.getElementById('expenses').getBoundingClientRect();
        durations.push(performance.now()-start);
      }
      return { before, after:rows(), medianMs:durations.sort((a,b)=>a-b)[5] };
    });
    console.log(browser.browserType().name(),result);
    if (!process.env.BASELINE_DIR) {
      assert.equal(result.before,60);
      assert.equal(result.after,60);
      assert.match(await page.textContent('#export-history'),/1500/);
      const downloaded = page.waitForEvent('download');
      await page.click('#export-history');
      const stream = await (await downloaded).createReadStream();
      let csv = '';
      for await (const chunk of stream) csv += chunk.toString('binary');
      assert.equal(csv.split('\r\n').length,1501);
      await page.click('#more-results');
      assert.equal(await page.locator('#expenses tr').count(),120);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      console.log('ok second page and 1500 exported records');
    }
  } finally { await page.close(); }
}));
