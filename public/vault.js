// Device-local encryption also runs in the service worker. Never send the key to the API.
const stores = ['expenses','loans','planning'];
const encode = value => new TextEncoder().encode(JSON.stringify(value));
const decoder = new TextDecoder();
let opening;

function open(name, version, upgrade) {
  return new Promise((resolve,reject) => {
    const request = indexedDB.open(name,version);
    request.onupgradeneeded = event => upgrade(request.result,event.oldVersion,request.transaction);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); opening = undefined; };
      resolve(db);
    };
  });
}

// Queue IDB requests synchronously. Web Crypto must run outside live IDB transactions.
function transact(db, names, mode, start) {
  return new Promise((resolve,reject) => {
    const tx = db.transaction(names,mode);
    const store = name => tx.objectStore(name);
    let result;
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(tx.error ?? new Error('Local transaction aborted'));
    try { start(store,value => { result = value; }); }
    catch (error) { tx.abort(); reject(error); }
  });
}

function read(db, name, key) {
  return transact(db,name,'readonly',(store,done) => {
    const request = store(name).get(key);
    request.onsuccess = () => done(request.result);
  });
}

async function deviceKey(create) {
  const keys = await open('finance-device-keys',1,db=>db.createObjectStore('keys'));
  try {
    let key = await read(keys,'keys','history');
    if (!key && create) {
      const candidate = await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
      // Two tabs may start the first migration together. Only the first may set the key.
      await transact(keys,'keys','readwrite',store => {
        const request = store('keys').get('history');
        request.onsuccess = () => { if (!request.result) store('keys').add(candidate,'history'); };
      });
      key = await read(keys,'keys','history');
    }
    if (!key || key.extractable || key.algorithm.name !== 'AES-GCM' || key.algorithm.length !== 256) {
      throw new Error('Device key unavailable');
    }
    return key;
  } finally { keys.close(); }
}

function params(name,{id,iv,status}) {
  return {name:'AES-GCM',iv,additionalData:encode(['finance-v1',name,id,status])};
}

async function seal(key,name,row,opaqueId) {
  // Planning IDs contain months and categories. Replace them with opaque storage keys.
  const id = name === 'planning' ? (opaqueId ?? crypto.randomUUID()) : row.id;
  const envelope = {id,iv:crypto.getRandomValues(new Uint8Array(12))};
  if (name==='expenses' && row.status==='pending') envelope.status='pending';
  envelope.ciphertext = await crypto.subtle.encrypt(params(name,envelope),key,encode(row));
  return envelope;
}

async function unseal(key,name,envelope) {
  const bytes = await crypto.subtle.decrypt(params(name,envelope),key,envelope.ciphertext);
  return JSON.parse(decoder.decode(bytes));
}

function upgrade(db,version,tx) {
  db.createObjectStore('control');
  if (version < 6) db.createObjectStore('planning',{keyPath:'id'});
  if (version < 5) db.createObjectStore('loans',{keyPath:'id'});
  if (!version) db.createObjectStore('expenses',{keyPath:'id'}).createIndex('status','status');
  else if (version < 3) {
    const cursor = tx.objectStore('expenses').openCursor();
    cursor.onsuccess = () => {
      if (!cursor.result) return;
      cursor.result.update({...cursor.result.value,revision:1});
      cursor.result.continue();
    };
  }
}

async function migrate(db,key) {
  const converted = {};
  for (const name of stores) {
    const rows = await transact(db,[name,'control'],'readonly',(store,done) => {
      const marker = store('control').get('seal');
      marker.onsuccess = () => {
        if (marker.result) return done(null);
        const all = store(name).getAll();
        all.onsuccess = () => done(all.result);
      };
    });
    if (!rows) return;
    if (rows.some(row=>row.ciphertext)) throw new Error('Incomplete vault metadata');
    converted[name] = await Promise.all(rows.map(row=>seal(key,name,row)));
  }
  const marker = await seal(key,'control',{id:'seal'});
  await unseal(key,'control',marker);
  // A crash, quota failure or parallel migration cannot leave a mixed history.
  await transact(db,[...stores,'control'],'readwrite',store => {
    const check = store('control').get('seal');
    check.onsuccess = () => {
      if (check.result) return;
      for (const name of stores) {
        const target = store(name);
        target.clear();
        for (const row of converted[name]) target.add(row);
      }
      store('control').add(marker,'seal');
    };
  });
}

async function initialize() {
  const db = await open('finance-expenses',7,upgrade);
  try {
    const marker = await read(db,'control','seal');
    const key = await deviceKey(!marker);
    if (!marker) await migrate(db,key);
    await unseal(key,'control',marker ?? await read(db,'control','seal'));
    return {db,key};
  } catch (error) { db.close(); throw error; }
}

function vault() {
  return opening ??= initialize().catch(error=>{opening=undefined;throw error;});
}

async function snapshot(db,key,name,{id,pending}={}) {
  const {records,version} = await transact(db,[name,'control'],'readonly',(store,done) => {
    const counter = store('control').get(name);
    const target = store(name);
    const request = pending ? target.index('status').getAll('pending') : target.getAll(id);
    request.onsuccess = () => done({records:request.result,version:counter.result ?? 0});
  });
  const rows = await Promise.all(records.map(record=>unseal(key,name,record)));
  return {rows,records,version};
}

export async function readRows(name,options) {
  const {db,key} = await vault();
  return (await snapshot(db,key,name,options)).rows;
}

export async function changeRows(name,change,id) {
  const {db,key} = await vault();
  // Compare versions inside the commit. Re-evaluate the mutation if a tab or sync won the race.
  for (;;) {
    const {rows,records,version} = await snapshot(db,key,name,{id});
    const byId = new Map(rows.map(row=>[row.id,row]));
    const keys = new Map(rows.map((row,i)=>[row.id,records[i].id]));
    const updates = new Map();
    const result = change(byId,row=>updates.set(row.id,row));
    if (!updates.size) return result;
    const encrypted = await Promise.all([...updates.values()].map(row=>seal(key,name,row,keys.get(row.id))));
    const committed = await transact(db,[name,'control'],'readwrite',(store,done) => {
      const counter = store('control').get(name);
      counter.onsuccess = () => {
        if ((counter.result ?? 0) !== version) return done(false);
        for (const row of encrypted) store(name).put(row);
        store('control').put(version+1,name);
        done(true);
      };
    });
    if (committed) return result;
  }
}
