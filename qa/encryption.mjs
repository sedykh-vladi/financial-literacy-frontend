import assert from 'node:assert/strict';
import {withBrowser,withServer} from './runtime.mjs';

await withBrowser(browser => withServer(async origin => {
  const page=await browser.newPage({serviceWorkers:'block',viewport:{width:320,height:680}});
  page.setDefaultTimeout(7500);
  await page.addInitScript(()=>{
    window.openTestDb=(name,version,upgrade)=>new Promise((resolve,reject)=>{
      const req=indexedDB.open(name,version);
      req.onupgradeneeded=()=>upgrade?.(req.result);
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error);
    });
    window.inspectStore=async(name,table,mutate)=>{
      const db=await window.openTestDb(name);
      return new Promise((resolve,reject)=>{
        const tx=db.transaction(table,mutate?'readwrite':'readonly');
        const target=tx.objectStore(table);
        const all=target.getAll();
        all.onsuccess=()=>mutate?.(target,all.result);
        tx.oncomplete=()=>{db.close();resolve(all.result);};
        tx.onabort=()=>reject(tx.error);
      });
    };
  });
  await page.goto(origin+'/health');
  const before=await page.evaluate(async()=>{
    const db=await window.openTestDb('finance-expenses',6,db=>{
      db.createObjectStore('expenses',{keyPath:'id'}).createIndex('status','status');
      for (const name of ['loans','planning']) db.createObjectStore(name,{keyPath:'id'});
    });
    const id=crypto.randomUUID();
    const tx=db.transaction(['expenses','loans','planning'],'readwrite');
    tx.objectStore('expenses').add({id,amount:12345,comment:'private purchase',status:'pending',revision:2});
    tx.objectStore('expenses').add({id:crypto.randomUUID(),amount:735,kind:'income',deleted:true,status:'pending',revision:3});
    tx.objectStore('loans').add({id:crypto.randomUUID(),amount:9500,name:'private loan',status:'pending'});
    tx.objectStore('planning').add({id:'plan:2026-03:home',label:'private budget',amount:17500,status:'pending',revision:1});
    tx.objectStore('planning').add({id:'investment:deposit:'+crypto.randomUUID(),label:'private deposit',amount:1700,status:'synced',revision:1});
    await new Promise(resolve=>tx.oncomplete=resolve);
    db.close();
    return id;
  });
  // Simulate a failed write of the migration, then retry in a fresh document.
  const failed=await page.evaluate(async()=>{
    const storage=await import('/storage.js');
    const original=IDBObjectStore.prototype.add;
    IDBObjectStore.prototype.add=function(...args) {
      if (this.name==='planning') original.apply(this,args); // duplicate key aborts the transaction
      return original.apply(this,args);
    };
    try { await storage.listLocalExpenses(); return false; }
    catch { return true; }
    finally { IDBObjectStore.prototype.add=original; }
  });
  assert.equal(failed,true);
  assert.deepEqual(await page.evaluate(async()=>{
    const old=await window.inspectStore('finance-expenses','expenses');
    return [old.length,old.some(r=>r.comment==='private purchase'),(await window.inspectStore('finance-expenses','control')).length];
  }),[2,true,0]);
  console.log('ok aborted migration preserves all plaintext records for retry');
  await page.reload();
  const result=await page.evaluate(async id=>{
    const storage=await import('/storage.js');
    const [expenses,plan,loans]=await Promise.all([storage.listPendingExpenses(),storage.listPlanning(),storage.listLoanEntries()]);
    const raw=await Promise.all(['expenses','loans','planning'].map(name=>window.inspectStore('finance-expenses',name)));
    const [key]=await window.inspectStore('finance-device-keys','keys');
    const envelopes=raw.flat();
    const hidden=envelopes.every(row=>Object.keys(row).every(k=>['id','status','iv','ciphertext'].includes(k))
      && row.ciphertext instanceof ArrayBuffer && row.iv.length===12 && !row.id.includes(':'));
    const ivs=new Set(envelopes.map(row=>String(row.iv)));
    const first=raw[0].find(row=>row.id===id);
    const changed=await Promise.all(['A','B'].map(comment=>storage.updateLocalExpense({id,comment},2)));
    const next=(await window.inspectStore('finance-expenses','expenses')).find(row=>row.id===id);
    return [expenses.length,expenses.find(r=>r.id===id).comment,expenses.some(r=>r.deleted),loans[0].name,plan.map(r=>r.label),
      key.algorithm.name,key.algorithm.length,key.extractable,hidden,ivs.size,changed.filter(Boolean).length,String(first.iv)!==String(next.iv)];
  },before);
  assert.deepEqual(result,[2,'private purchase',true,'private loan',['private deposit','private budget'],'AES-GCM',256,false,true,5,1,true]);
  console.log('ok encrypted migration, non-exportable key, unique IVs and concurrent updates');
  await page.reload();
  assert.equal(await page.evaluate(async id=>(await (await import('/storage.js')).listLocalExpenses()).find(r=>r.id===id).revision,before),3);
  assert.equal(await page.evaluate(async()=>{
    const storage=await import('/storage.js');
    const [row]=await window.inspectStore('finance-expenses','loans',(store,[row])=>{
      const ciphertext=row.ciphertext.slice(0);
      new Uint8Array(ciphertext)[0]^=1;
      store.put({...row,ciphertext});
    });
    try { await storage.listLoanEntries(); return false; }
    catch { return true; }
    finally { await window.inspectStore('finance-expenses','loans',store=>store.put(row)); }
  }),true);
  console.log('ok modified ciphertext is rejected after reopening');
  await page.evaluate(async()=>window.inspectStore('finance-device-keys','keys',store=>store.clear()).then(()=>true));
  await page.goto(origin+'/');
  await page.waitForSelector('#storage-error');
  assert.equal(await page.isVisible('#app-content'),false);
  assert.deepEqual(await page.evaluate(async()=>[
    (await window.inspectStore('finance-device-keys','keys')).length,
    (await window.inspectStore('finance-expenses','expenses')).length,
    (await window.inspectStore('finance-expenses','planning')).length,
  ]),[0,2,2]);
  console.log('ok missing key prevents plaintext fallback and destructive reset');
  await page.close();
}));
