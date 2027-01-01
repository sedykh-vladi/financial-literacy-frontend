import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { withBrowser, withServer } from './runtime.mjs';

let code, sends = 0;
const telegram = {ownerId:'777', async sendCode(value) { code = value; sends++; }};

await withBrowser(browser => withServer(async (origin,server) => {
  const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'ru-RU'});
  const errors = [];
  page.on('pageerror',err=>errors.push(err.message));
  page.setDefaultTimeout(7500);
  const get = path=>page.evaluate(async path=>(await fetch(path)).status,path);
  try {
    await page.goto(origin+'/#history');
    await page.waitForSelector('#send-code');
    await page.waitForFunction(()=>navigator.serviceWorker.controller);
    assert.equal(await get('/api/expenses'),401);
    assert.equal(await page.isVisible('#history-screen'),false);
    assert.equal(await page.isVisible('#owner-password'),true);
    assert.equal(await page.isVisible('#owner-username'),true);
    assert.equal(await page.isVisible('#login-back'),false);
    const secret = randomBytes(20).toString('hex');
    await page.fill('#owner-username','Владелец');
    await page.fill('#owner-password',secret);
    await page.click('#send-code');
    await page.waitForSelector('#login-code');
    assert.equal(await page.isVisible('#owner-password'),false);
    assert.match(code,/^\d{6}$/);
    assert.equal(await page.isDisabled('#send-code'),true);
    const previousCode=code;
    await page.fill('#login-code','123');
    await page.click('#login-back');
    assert.equal(await page.isVisible('#login-code'),false);
    assert.equal(await page.inputValue('#owner-password'),'');
    assert.equal(await page.inputValue('#owner-username'),'Владелец');
    assert.equal(await page.isEnabled('#send-code'),true);
    await page.reload();
    await page.waitForSelector('#send-code:enabled');
    await page.click('#send-code');
    await page.waitForSelector('#login-code');
    assert.equal(await page.inputValue('#login-code'),'');
    assert.equal(sends,2);
    assert.notEqual(previousCode,code);
    console.log('ok back, reload and return with a fresh code');
    await page.reload();
    await page.waitForSelector('#login-code');
    const storage=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('finance.telegram.pending')));
    assert.deepEqual(Object.keys(storage).sort(),['challengeId','expiresAt','retryAt']);
    await page.fill('#login-code',previousCode);
    await page.click('#login-submit');
    await page.waitForSelector('#login-feedback[data-error=true]');
    assert.equal(await get('/api/expenses'),401);
    await page.fill('#login-code',code.slice(0,3)+' '+code.slice(3));
    await page.click('#login-submit');
    await page.waitForSelector('#history-screen');
    assert.equal(await get('/api/expenses'),200);
    assert.match(await page.textContent('#session-note'),/Telegram/);
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('finance.telegram.pending')),null);
    assert.equal(await page.evaluate(()=>document.cookie.includes('finance_local_session')),false);
    console.log('ok login, wrong code, retry, refresh and private session');

    const disconnect = socket=>socket.destroy();
    server.on('connection',disconnect);
    server.closeAllConnections();
    try {
      await page.reload();
      await page.waitForSelector('#history-screen');
      assert.match(await page.textContent('#session-note'),/Telegram/);
      await page.click('.app-nav [href="#expenses"]');
      await page.fill('#amount','175');
      await page.click('#save');
      await page.waitForSelector('#recent .recent-open');
      // Simulate returning to a suspended tab after its offline authorization has expired.
      await page.evaluate(()=>{
        const now = Date.now;
        Date.now = () => now()+31*86400000;
        try { document.dispatchEvent(new Event('visibilitychange')); }
        finally { Date.now = now; }
      });
      await page.waitForSelector('#send-code');
      assert.equal(await page.isVisible('#app-content'), false);
      console.log('ok expired offline session locks on resume');
    } finally { server.off('connection',disconnect); }
    await page.reload();
    await page.waitForFunction(()=>document.querySelector('#expenses .synced'));
    assert.equal(await page.locator('#expenses tr').count(),1);
    console.log('ok offline access after login, sync after reconnect');

    await page.click('#profile-link');
    await page.click('#credentials-panel summary');
    await page.fill('#credentials-form [name=username]','Владелец');
    await page.fill('#credentials-form [name=password]',secret);
    await page.fill('#credentials-form [name=confirm]',secret+'a');
    await page.click('#credentials-form button');
    assert.match(await page.textContent('#credentials-feedback'),/не совпадают/);
    await page.fill('#credentials-form [name=confirm]',secret);
    await page.click('#credentials-form button');
    await page.waitForSelector('#credentials-feedback[data-error=false]');
    assert.equal(await page.inputValue('#credentials-form [name=password]'),'');
    await page.click('#sign-out');
    await page.waitForSelector('#send-code');
    assert.equal(await page.isVisible('#app-content'),false);
    assert.equal(await get('/api/planning'),401);
    assert.equal(await page.evaluate(()=>localStorage.getItem('finance-offline-session-expiry')),null);
    assert.equal(await page.evaluate(()=>localStorage.getItem('finance-offline-login-provider')),null);
    await page.reload();
    await page.waitForSelector('#send-code');
    assert.equal(await page.isVisible('#login-code'),false);
    assert.equal(await page.isVisible('#owner-username'),true);
    await page.fill('#owner-username','Владелец');
    await page.fill('#owner-password',secret+'a');
    await page.click('#login-submit');
    await page.waitForSelector('#login-feedback[data-error=true]');
    assert.match(await page.textContent('#login-feedback'),/Неверный логин или пароль/);
    assert.equal(await page.isEnabled('#send-code'),true);
    await page.fill('#owner-password',secret);
    await page.click('#login-submit');
    await page.waitForSelector('#settings-screen');
    assert.match(await page.textContent('#session-note'),/по паролю/);
    await page.reload();
    await page.waitForSelector('#settings-screen');
    assert.match(await page.textContent('#session-note'),/по паролю/);
    await page.click('#credentials-panel summary');
    assert.equal(await page.isVisible('#credentials-form'),false);
    assert.equal(await page.locator('#expenses tr').count(),1);
    assert.equal(await get('/api/expenses'),200);
    assert.equal(sends,2);
    assert.equal(await page.evaluate(secret=>JSON.stringify([localStorage,sessionStorage]).includes(secret),secret),false);
    console.log('ok profile setup, username, password and shared history without another OTP');
    await page.click('#sign-out');
    await page.waitForSelector('#send-code');
    assert.deepEqual(errors,[]);
    console.log('ok logout, no offline authorization after logout');
  } finally {await page.close();}
},{telegram}));
