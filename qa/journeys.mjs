import assert from 'node:assert/strict';
import { withBrowser, withServer } from './runtime.mjs';

await withBrowser(browser => withServer(async origin => {
  const page = await browser.newPage({viewport:{width:390,height:844},locale:'ru-RU',serviceWorkers:'block'});
  const errors = [];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('dialog',dialog=>dialog.accept());
  page.setDefaultTimeout(5000);
  const wait = condition=>page.waitForFunction(condition);
  const ready = async screen=>{
    await page.goto(origin+'/?month=2026-03#'+screen);
    await wait(()=>!document.querySelector('#save').disabled);
  };
  const nav = async screen=>{
    await page.click('.app-nav [href="#'+screen+'"]');
    await page.waitForSelector('#'+screen+'-screen:not([hidden])');
  };
  try {
    await ready('expenses');
    await page.fill('#amount','100+25');
    await page.selectOption('#category','new');
    await page.fill('#catalog input','Учёба');
    await page.click('#catalog button');
    await page.waitForSelector('#amount');
    assert.equal(await page.inputValue('#amount'),'100+25');
    assert.equal(await page.textContent('#category option:checked'),'Учёба');
    const customId = await page.inputValue('#category');
    await page.click('#moment summary');
    await page.fill('#date','2026-03-19');
    await page.click('#save');
    await wait(()=>document.querySelector('#expenses .synced'));
    const [saved] = await (await fetch(origin+'/api/expenses')).json();
    assert.equal(saved.category,customId);
    assert.equal(saved.amount,12500);
    assert.equal(saved.date,'2026-03-19');
    console.log('ok new category selected and submitted with retained amount');

    await nav('charts');
    await page.click('.chart:first-child .period-custom summary');
    await page.fill('.chart:first-child [name=from]','2026-03-01');
    await page.fill('.chart:first-child [name=to]','2026-03-31');
    await page.click('.chart:first-child .slice-label');
    await page.click('.chart:first-child .chart-inspect');
    await page.waitForSelector('#expenses .transaction-link');
    assert.equal(await page.inputValue('#history-filters [name=from]'),'2026-03-01');
    assert.equal(await page.inputValue('#history-filters [name=category]'),customId);
    await page.click('#back-chart');
    await page.waitForSelector('#charts-screen');
    assert.equal(await page.inputValue('.chart:first-child select'),customId);
    await page.click('.chart-tabs button:last-child');
    await page.waitForSelector('.chart:last-child .chart-empty');
    await page.click('.chart-tabs button:first-child');
    assert.equal(await page.inputValue('.chart:first-child [name=to]'),'2026-03-31');
    console.log('ok custom chart dates, drill-down, return and mobile switch');

    await nav('plan');
    await page.click('.distribution summary');
    const limit = async (category,value)=>{
      await page.selectOption('#allocation select',category);
      await page.fill('#allocation [name=amount]',value);
      await page.click('#allocation button:first-of-type');
      await wait(()=>document.querySelector('#allocation .feedback').textContent.includes('Сохранено'));
    };
    await limit('groceries','500');
    await limit('home','1200');
    await page.click('#plan-next');
    await page.waitForSelector('#copy-limits');
    await page.click('.distribution summary');
    await limit('groceries','800');
    await page.click('#copy-limits');
    await wait(()=>document.querySelector('#copy-result').textContent.includes('добавлены'));
    await page.waitForSelector('#copy-limits',{state:'hidden'});
    await page.selectOption('#allocation select','home');
    assert.equal(await page.inputValue('#allocation [name=amount]'),'1200,00');
    await page.selectOption('#allocation select','groceries');
    assert.equal(await page.inputValue('#allocation [name=amount]'),'800,00');
    assert.equal(await page.locator('#limits .finance-line').count(),2);
    console.log('ok existing limit protected when copying the previous month');

    await page.click('#profile-link');
    await page.selectOption('#theme','dark');
    await page.selectOption('#density','compact');
    await page.uncheck('#show-math');
    await page.reload();
    await page.waitForSelector('#theme');
    assert.equal(await page.inputValue('#theme'),'dark');
    assert.equal(await page.inputValue('#density'),'compact');
    assert.equal(await page.isChecked('#show-math'),false);
    assert.deepEqual(errors,[]);
    console.log('ok profile preferences persist across reload');
  } finally { await page.close(); }
}));
