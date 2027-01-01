import assert from 'node:assert/strict';
import {withBrowser,withServer} from './runtime.mjs';

let code;
const telegram={ownerId:'777',matchesUsername:user=>user==='my_owner',async sendCode(value){code=value;}};

// WebKit's headless test runner has no iOS authenticator. Exercise its client path with a fixture.
function webkitFixture() {
  const credential=options=>({
    rawId:new Uint8Array([0,5,241,255]).buffer,authenticatorAttachment:'platform',
    getClientExtensionResults:()=>({prf:{enabled:true,results:{first:new Uint8Array(32).fill(13).buffer}}}),
    response:{
      clientDataJSON:new TextEncoder().encode(JSON.stringify({
        type:'webauthn.get',origin:location.origin,
        challenge:btoa(String.fromCharCode(...options.challenge)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,''),
      })).buffer,
      authenticatorData:new Uint8Array([...new Uint8Array(32),5]).buffer,
    },
  });
  Object.defineProperty(window,'PublicKeyCredential',{value:{isUserVerifyingPlatformAuthenticatorAvailable:async()=>true}});
  Object.defineProperty(navigator,'credentials',{value:{
    create:async({publicKey})=>credential(publicKey),
    get:async({publicKey})=>credential(publicKey),
  }});
}

await withBrowser(browser => withServer(async (address,server)=>{
  const origin=address.replace('127.0.0.1','localhost');
  const webkit=browser.browserType().name()==='webkit';
  const page=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true,locale:'ru-RU',
    userAgent:webkit ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) AppleWebKit/605.1.15 Mobile/15 Safari/604.1'
      : 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36'});
  page.setDefaultTimeout(7500);
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  if (webkit) await page.addInitScript(webkitFixture);
  else {
    const client=await page.context().newCDPSession(page);
    await client.send('WebAuthn.enable');
    await client.send('WebAuthn.addVirtualAuthenticator',{options:{
      protocol:'ctap2',ctap2Version:'ctap2_1',transport:'internal',hasResidentKey:true,hasUserVerification:true,
      isUserVerified:true,automaticPresenceSimulation:true,hasPrf:true,hasHmacSecret:true,
    }});
  }
  const pin='264829';
  const click=id=>page.click(id);
  const wait=id=>page.waitForSelector(id);
  const fill=(id,text)=>page.fill(id,text);
  // WebKit can fail a protocol-offline navigation before the service worker runs.
  const reopen=async selector=>{
    if (!webkit) {
      await page.reload();
      return wait(selector);
    }
    const disconnect=socket=>socket.destroy();
    server.on('connection',disconnect);
    server.closeAllConnections();
    try {
      await page.context().setOffline(false);
      await page.reload();
      await wait(selector);
    } finally {
      await page.context().setOffline(true);
      server.off('connection',disconnect);
    }
  };
  const panel=async()=>{
    await wait('#phone-lock');
    if (!await page.locator('#phone-lock').evaluate(node=>node.open)) await click('#phone-lock summary');
  };
  const submit=async(name)=>{
    await page.getByRole('button',{name,exact:true}).click();
    await wait('#pin-save:enabled');
  };
  try {
    await page.goto(origin+'/#settings');
    await wait('#send-code');
    await page.waitForFunction(()=>navigator.serviceWorker.controller);
    assert.equal(await page.isVisible('#unlock-screen'),false);
    await click('#send-code');
    await fill('#telegram-username','my_owner');
    await click('#login-submit');
    await wait('#login-code');
    await fill('#login-code',code);
    await click('#login-submit');
    await panel();
    await fill('#pin-new',pin);
    await fill('#pin-repeat',pin);
    await click('#pin-save');
    await wait('#device-toggle');
    if (process.env.T) await page.locator('#phone-lock').screenshot({path:process.env.T+'/settings-'+browser.browserType().name()+'.png'});
    await click('#device-toggle');
    await fill('#pin-old','123456');
    await submit('Продолжить');
    assert.match(await page.textContent('#pin-feedback'),/Неверный/);
    await fill('#pin-old',pin);
    await submit('Продолжить');
    await submit('Создать ключ доступа');
    assert.equal(await page.textContent('#pin-save'),'Проверить и включить');
    assert.equal(await page.evaluate(async()=>Boolean((await (await import('/vault.js')).phoneProtection()).device)),false);
    await click('#pin-save');
    await wait('#lock-now');
    await page.waitForFunction(()=>document.querySelector('#device-toggle').textContent.includes('Отключить'));
    assert.equal(await page.evaluate(async()=>{
      const {device}=await (await import('/vault.js')).phoneProtection();
      return Object.keys(device).sort().join(',')==='id,salt,wrapped' && device.wrapped.byteLength===40;
    }),true);
    console.log(webkit ? 'ok WebKit fixture enrollment' : 'ok Chromium platform WebAuthn and PRF enrollment');
    await page.context().setOffline(true);
    await page.evaluate(async()=>{
      const storage=await import('/storage.js');
      await storage.saveLocalExpense({id:crypto.randomUUID(),date:'2026-03-22',kind:'expense',amount:5011,category:'home',comment:'offline'});
    });
    await click('#lock-now');
    await wait('#unlock-device');
    assert.match(await page.textContent('#unlock-device'),webkit ? /Face ID/ : /Биометрия/);
    if(process.env.T) await page.screenshot({path:process.env.T+'/unlock-'+browser.browserType().name()+'.png'});
    await click('#unlock-device');
    await wait('#phone-lock');
    assert.equal(await page.evaluate(async()=> (await (await import('/storage.js')).listPendingExpenses())[0].comment),'offline');
    await reopen('#unlock-device');
    await click('#unlock-device');
    await panel();
    console.log('ok offline device unlock including restart in a signed-in session');
    const resumeAfter=ms=>page.evaluate(ms=>{
      const now=Date.now;
      try {
        Object.defineProperty(document,'hidden',{value:true,configurable:true});
        document.dispatchEvent(new Event('visibilitychange'));
        const concealed=document.documentElement.classList.contains('privacy-cover');
        Date.now=()=>now()+ms;
        delete document.hidden;
        document.dispatchEvent(new Event('visibilitychange'));
        return concealed && !document.documentElement.classList.contains('privacy-cover');
      } finally {Date.now=now;}
    },ms);
    assert.equal(await resumeAfter(20000),true);
    assert.equal(await page.isVisible('#app-content'),true);
    assert.equal(await resumeAfter(61000),true);
    await wait('#unlock-device');
    console.log('ok privacy while backgrounded and default timeout after suspended timers');
    await page.evaluate(()=>{
      const previous=navigator.credentials.get.bind(navigator.credentials);
      navigator.credentials.get=async options=>{
        navigator.credentials.get=previous;
        const {rawId,response}=await previous(options);
        return {rawId,response,getClientExtensionResults:()=>({})};
      };
    });
    await click('#unlock-device');
    await wait('#unlock-feedback[data-error=true]');
    assert.match(await page.textContent('#unlock-feedback'),/Не удалось/);
    assert.equal(await page.isVisible('#app-content'),false);
    await page.evaluate(()=>{
      const previous=navigator.credentials.get.bind(navigator.credentials);
      navigator.credentials.get=async()=>{
        navigator.credentials.get=previous;
        throw new DOMException('Cancelled','NotAllowedError');
      };
    });
    await click('#unlock-device');
    await wait('#unlock-feedback[data-error=true]');
    assert.match(await page.textContent('#unlock-feedback'),/отменена/);
    assert.equal(await page.isVisible('#app-content'),false);
    await fill('#unlock-pin',pin);
    await click('#unlock-form button');
    await panel();
    await click('#device-toggle');
    await fill('#pin-old',pin);
    await click('#pin-save');
    await wait('#lock-now');
    await click('#lock-now');
    await wait('#unlock-screen');
    assert.equal(await page.isVisible('#unlock-device'),false);
    await fill('#unlock-pin',pin);
    await click('#unlock-form button');
    await panel();
    console.log('ok missing PRF, cancellation, fallback to PIN, disconnect and unlock with PIN');
    await page.context().setOffline(false);
    await page.waitForFunction(()=>document.querySelector('#queue-info').textContent.includes('· 0  /  Отклонено · 0'));
    await click('#lock-now');
    await wait('#unlock-exit');
    await page.context().setOffline(true);
    await resumeAfter(31*86400000);
    await wait('#login-screen');
    assert.equal(await page.isVisible('#unlock-screen'),false);
    assert.equal(await page.isVisible('#app-content'),false);
    console.log('ok session expiry requires account login even with a valid local PIN');
    await page.context().setOffline(false);
    await wait('#unlock-exit');
    await click('#unlock-exit');
    await wait('#send-code');
    await page.context().setOffline(true);
    await reopen('#login-screen');
    assert.equal(await page.isVisible('#unlock-screen'),false);
    assert.equal(await page.isVisible('#app-content'),false);
    assert.deepEqual(errors,[]);
    console.log('ok logout denies offline access to a PIN-protected journal');
  } catch(err) {
    console.error(errors,await page.evaluate(()=>document.body.innerText.slice(-650)));
    throw err;
  } finally {await page.close();}
},{telegram}));
