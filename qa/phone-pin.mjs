import assert from 'node:assert/strict';
import {withBrowser,withServer} from './runtime.mjs';

await withBrowser(browser => withServer(async origin=>{
  const desktop=await browser.newPage({viewport:{width:375,height:790},serviceWorkers:'block'});
  await desktop.goto(origin+'/#settings');
  await desktop.waitForSelector('#settings-screen');
  assert.equal(await desktop.isVisible('#phone-lock'),false);
  await desktop.close();
  for(const userAgent of ['Mozilla/5.0 (iPad) AppleWebKit Mobile Safari','Mozilla/5.0 (Linux; Android 15) Chrome/131 Safari']) {
    const tablet=await browser.newPage({isMobile:true,hasTouch:true,userAgent,serviceWorkers:'block'});
    await tablet.goto(origin+'/#settings');
    await tablet.waitForSelector('#settings-screen');
    assert.equal(await tablet.isVisible('#phone-lock'),false);
    await tablet.close();
  }
  console.log('ok narrow desktops, iPads and Android tablets do not offer phone unlock');

  const phone=await browser.newPage({viewport:{width:375,height:800},hasTouch:true,isMobile:true,locale:'ru-RU',
    userAgent:process.env.WEBKIT ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) AppleWebKit/605.1.15 Mobile/15 Safari/604.1' :
    'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36'});
  phone.setDefaultTimeout(7500);
  const errors=[];
  const posts=[];
  phone.on('pageerror',err=>errors.push(err.message));
  phone.on('request',req=>{if(req.postData()) posts.push(req.postData());});
  const visible=id=>phone.waitForSelector(id);
  const click=id=>phone.click(id);
  const fill=(id,text)=>phone.fill(id,text);
  const enter=async pin=>{
    await fill('#unlock-pin',pin);
    await click('#unlock-form button');
  };
  const panel=async()=>{
    if(!await phone.locator('#phone-lock').evaluate(node=>node.open)) await click('#phone-lock summary');
  };
  const first='729318', second='845621';
  try {
    await phone.goto(origin+'/#settings');
    await visible('#phone-lock');
    await phone.waitForFunction(()=>navigator.serviceWorker.controller);
    await phone.context().setOffline(true);
    await phone.evaluate(async()=>{
      const store=await import('/storage.js');
      await store.saveLocalExpense({id:crypto.randomUUID(),date:'2026-03-22',kind:'expense',amount:5011,category:'home',comment:'hidden purchase'});
      await store.savePlanning({id:'plan:2026-03:home',label:'Private',amount:7000});
    });
    await panel();
    await fill('#pin-new',first);
    await fill('#pin-repeat','123456');
    await click('#pin-save');
    await visible('#pin-feedback[data-error=true]');
    await fill('#pin-repeat',first);
    await click('#pin-save');
    await visible('#lock-now');
    assert.equal(await phone.evaluate(async()=>{
      const read=async(name,table,key)=>new Promise((resolve,reject)=>{
        const request=indexedDB.open(name);
        request.onerror=()=>reject(request.error);
        request.onsuccess=()=>{
          const db=request.result;
          const record=db.transaction(table).objectStore(table).get(key);
          record.onsuccess=()=>{db.close();resolve(record.result);};
          record.onerror=()=>reject(record.error);
        };
      });
      const key=await read('finance-device-keys','keys','history');
      const {iv,ciphertext}=await read('finance-expenses','control','seal');
      const additionalData=new TextEncoder().encode(JSON.stringify(['finance-v1','control','seal',null]));
      return crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData},key,ciphertext).then(()=>true,()=>false);
    }),false);
    await click('#lock-now');
    await visible('#unlock-screen');
    assert.equal(await phone.isVisible('#app-content'),false);
    assert.equal(await phone.evaluate(async()=> {
      const storage=await import('/storage.js');
      try { await storage.listLocalExpenses(); return false; } catch { return true; }
    }),true);
    if(process.env.T) await phone.screenshot({path:process.env.T+'/pin-'+browser.browserType().name()+'.png'});
    await enter('000000');
    await visible('#unlock-feedback[data-error=true]');
    assert.match(await phone.textContent('#unlock-feedback'),/Неверный/);
    await enter(first);
    await visible('#phone-lock');
    assert.equal(await phone.evaluate(async()=> (await (await import('/storage.js')).listPendingExpenses())[0].comment),'hidden purchase');
    console.log('ok lock guards encryption and supports offline PIN');
    await panel();
    await click('#pin-change');
    await fill('#pin-old',first);
    await fill('#pin-new',second);
    await fill('#pin-repeat',second);
    await click('#pin-save');
    await visible('#lock-now');
    await phone.selectOption('#lock-delay','0');
    await phone.evaluate(()=>{
      Object.defineProperty(document,'hidden',{value:true,configurable:true});
      document.dispatchEvent(new Event('visibilitychange'));
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await visible('#unlock-screen');
    await enter(first);
    await visible('#unlock-feedback[data-error=true]');
    await enter(second);
    await visible('#settings-screen');
    await phone.context().setOffline(false);
    await phone.waitForFunction(()=>document.querySelector('#queue-info').textContent.includes('· 0  /  Отклонено · 0'));
    await phone.reload();
    await visible('#unlock-screen');
    assert.equal(await phone.isVisible('#app-content'),false);
    await enter(second);
    await visible('#phone-lock');
    await panel();
    await click('#pin-disable');
    await fill('#pin-old',second);
    await click('#pin-save');
    await visible('#pin-new');
    await phone.reload();
    await visible('#settings-screen');
    assert.equal(await phone.evaluate(async()=> (await (await import('/storage.js')).listLocalExpenses())[0].comment),'hidden purchase');
    assert.equal(posts.some(data=>data.includes(JSON.stringify(first))||data.includes(JSON.stringify(second))),false);
    assert.deepEqual(errors,[]);
    console.log('ok auto-lock, new PIN, cold restart, sync and safe disable');
    await panel();
    await fill('#pin-new',first);
    await fill('#pin-repeat',first);
    await click('#pin-save');
    await click('#lock-now');
    for (let n=1;n<=5;n++) {
      await enter('000000');
      await visible('#unlock-feedback[data-error=true]');
    }
    assert.match(await phone.textContent('#unlock-feedback'),/минуту/);
    await phone.reload();
    await visible('#unlock-screen');
    await enter(first);
    await visible('#unlock-feedback[data-error=true]');
    assert.match(await phone.textContent('#unlock-feedback'),/минуту/);
    await phone.evaluate(()=>{
      const time=Date.now();
      Date.now=()=>time+61000;
    });
    await enter(first);
    await visible('#phone-lock');
    console.log('ok persistent cooldown and recovery after one minute');
  } finally {await phone.close();}
}));
