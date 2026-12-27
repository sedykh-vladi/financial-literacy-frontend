import assert from 'node:assert/strict';
import { withBrowser, withServer } from './runtime.mjs';

// Real clicks and connectivity changes against the local REST server, without the user's database.
await withBrowser(browser => withServer(async (origin,server) => {
  const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'ru-RU'});
  const api = async path => {
    const response = await fetch(origin+'/api/'+path);
    assert.ok(response.ok,path);
    return response.json();
  };
  const errors = [];
  if (process.env.QA_TRACE) {
    server.on('request',(req,res)=>res.on('finish',()=>console.log(req.method,req.url,res.statusCode)));
    page.on('requestfailed',req=>console.log('FETCH',req.url(),req.failure().errorText));
    page.on('pageerror',err=>console.log('PAGE',err.message));
  }
  page.on('pageerror',err=>errors.push(err.message));
  page.on('dialog',dialog=>dialog.accept());
  page.setDefaultTimeout(7500);
  const click = q=>page.locator(q).first().click();
  const fill = (q,value)=>page.locator(q).fill(value);
  const go = async id=>{
    await click('a[href="#'+id+'"]');
    await page.waitForFunction(id=>location.hash==='#'+id && document.querySelector('#'+(id==='incomes'?'expenses':id)+'-screen:not([hidden])') && (id!=='expenses' || !document.querySelector('#subcategory').disabled),id);
  };
  const ready = async()=>page.waitForFunction(()=>navigator.serviceWorker.controller && !document.getElementById('save').disabled);
  const waitSave = ()=>page.waitForFunction(()=>!document.getElementById('save').disabled && !document.getElementById('amount').value);
  const queueDrained = ()=>page.waitForFunction(()=>document.querySelector('#queue-info').textContent.includes('· 0  /  Отклонено · 0'));
  // WebKit's protocol-level offline mode can abort navigation before the service
  // worker sees it. During reopens, disconnect the actual HTTP service instead.
  const reopen = async () => {
    if (!process.env.WEBKIT) return page.reload();
    const disconnect = socket => socket.destroy();
    server.on('connection',disconnect);
    server.closeAllConnections();
    try {
      await page.context().setOffline(false);
      await page.reload();
      await ready();
    } finally {
      await page.context().setOffline(true);
      server.off('connection',disconnect);
    }
  };
  const online = async state=>{
    await page.context().setOffline(!state);
    await page.waitForFunction(state=>navigator.onLine===state,state);
  };
  try {
    await page.goto(origin+'/?month=2026-11#expenses');
    await ready();
    await page.waitForFunction(()=>document.querySelector('#last-sync').textContent.includes('Последняя'));
    await online(false);
    await reopen();
    await ready();
    console.log('ok offline shell and cold start');
    await fill('#amount','10,50');
    await click('[data-op="+"]');
    await page.locator('#amount').pressSequentially('5');
    assert.equal(await page.inputValue('#amount'),'10,50+5');
    await fill('#comment','Тестовая покупка');
    await click('#save');
    await waitSave();
    await go('incomes');
    await fill('#amount','1200');
    await click('#save');
    await waitSave();
    assert.equal((await api('expenses')).length,0);
    await go('expenses');
    await fill('#amount','118+2');
    await go('history');
    await click('#expenses .debit');
    await click('#transaction-actions summary');
    await click('#edit-transaction');
    await fill('#amount','20,50');
    await click('#save');
    await page.waitForSelector('#transaction-editor',{state:'hidden'});
    await go('expenses');
    assert.equal(await page.inputValue('#amount'),'118+2');
    assert.match(await page.textContent('#save'),/120/);
    await fill('#amount','');
    console.log('ok offline write and edit, entry draft retained');
    await go('history');
    await click('#expenses .debit');
    await click('#transaction-actions summary');
    await click('#pin-entry');
    await reopen();
    await ready();
    await go('expenses');
    await click('.favorite');
    assert.equal(await page.inputValue('#amount'),'20,50');
    assert.equal(await page.inputValue('#comment'),'Тестовая покупка');
    assert.equal(await page.locator('#expenses tr').count(),2);
    console.log('ok favorites available offline without automatic re-post');
    await go('loans');
    await fill('#loan-amount','5000');
    await click('#loan-form button');
    await fill('#payment-amount','1500');
    await click('#payment-form summary');
    await fill('#payment-interest','100');
    await click('#payment-form button[type=submit]');
    await page.waitForFunction(()=>document.querySelector('#loan-list progress')?.value===140000);
    await go('investments');
    await fill('#investment [name=amount]','350');
    await fill('#investment [name=label]','Счёт');
    await click('#investment button');
    await page.waitForSelector('#movements .credit');
    await go('plan');
    await click('.distribution summary');
    await fill('#allocation input[name=amount]','500');
    await click('#allocation button');
    await page.waitForSelector('#limits progress');
    await click('#plan-next');
    await click('#copy-limits');
    await page.waitForSelector('#limits progress');
    assert.equal((await api('planning')).length,0);
    console.log('ok loans, interest, investments and limit copy offline');
    await online(true);
    await queueDrained();
    const [expense] = await api('expenses');
    assert.equal(expense.amount,2050);
    assert.equal((await api('expense-changes'))[0].revision,2);
    assert.equal((await api('incomes'))[0].amount,120000);
    assert.equal((await api('loan-entries')).length,2);
    const planning = await api('planning');
    assert.equal(planning.filter(r=>r.id.startsWith('plan:')).length,2);
    assert.equal(planning.filter(r=>r.id.startsWith('investment:')).length,1);
    console.log('ok automatic reconnect and REST values');
    await go('settings');
    await click('#retry-sync');
    await page.waitForSelector('#retry-sync:enabled');
    assert.equal((await api('expenses')).length,1);
    assert.equal((await api('incomes')).length,1);
    await online(false);
    await go('history');
    await click('#expenses .debit');
    await click('#transaction-actions summary');
    await click('#delete-transaction');
    await page.waitForSelector('#expenses .debit',{state:'detached'});
    await reopen();
    await ready();
    assert.equal(await page.locator('#expenses tr').count(),1);
    assert.equal((await api('expenses')).length,1);
    await online(true);
    await queueDrained();
    assert.deepEqual(await api('expenses'),[]);
    assert.deepEqual(await api('expense-changes'),[{id:expense.id,revision:3,deleted:true}]);
    assert.equal((await api('incomes')).length,1);
    assert.deepEqual(errors,[]);
    console.log('ok retry without duplicates, offline deletion persisted and synced as tombstone');
  } catch (error) {
    console.error('Queue',await page.textContent('#queue-info'),await page.textContent('#sync-status'));
    throw error;
  } finally { await page.close(); }
}));
