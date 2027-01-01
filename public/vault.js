// Device-local encryption also runs in the service worker. Never send the key to the API.
const stores = ['expenses','loans','planning'];
const encode = value => new TextEncoder().encode(JSON.stringify(value));
const decoder = new TextDecoder();
let opening, unlocked;
let generation = 0;
const database = () => open('finance-expenses',8,upgrade);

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
  if (version < 7) db.createObjectStore('control');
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
  const db = await database();
  try {
    const marker = await read(db,'control','seal');
    const lock = await read(db,'control','lock');
    if (lock && unlocked?.id !== lock.id) throw new Error('Locked');
    const key = lock ? unlocked.key : await deviceKey(!marker);
    if (!marker) await migrate(db,key);
    await unseal(key,'control',marker ?? await read(db,'control','seal'));
    return {db,key,lockId:lock?.id};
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
  const {db,key,lockId} = await vault();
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
      const lock = store('control').get('lock');
      const counter = store('control').get(name);
      counter.onsuccess = () => {
        if (lock.result?.id !== lockId) return counter.transaction.abort();
        if ((counter.result ?? 0) !== version) return done(false);
        for (const row of encrypted) store(name).put(row);
        store('control').put(version+1,name);
        done(true);
      };
    });
    if (committed) return result;
  }
}

// A PIN protects a new data key. The original, automatically accessible key cannot open locked rows.
export async function phoneProtection() {
  const db = await database();
  try { return await read(db,'control','lock'); }
  finally { db.close(); }
}

function forgetVault() {
  generation++;
  unlocked = undefined;
  const previous = opening;
  opening = undefined;
  previous?.then(({db})=>db.close(),()=>{});
}

export function lockJournal() {
  forgetVault();
}

async function pinKey(pin,salt) {
  if (!/^[0-9]{6}$/.test(pin)) throw new Error('pin');
  const input = await crypto.subtle.importKey('raw',new TextEncoder().encode(pin),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt},
    input,{name:'AES-KW',length:256},false,['wrapKey','unwrapKey']);
}

const unwrap = (bytes,wrappingKey,extractable=false) => crypto.subtle.unwrapKey(
  'raw',bytes,wrappingKey,'AES-KW',{name:'AES-GCM'},extractable,['encrypt','decrypt']);

async function pinEnvelope(pin,key) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const wrapped = await crypto.subtle.wrapKey('raw',key,await pinKey(pin,salt),'AES-KW');
  return {salt,wrapped};
}

async function countAttempt(id,success) {
  const db=await database();
  try {
    return await transact(db,'control','readwrite',(store,done)=>{
      const request=store('control').get('lock');
      request.onsuccess=()=>{
        const lock=request.result;
        if (lock?.id!==id) return request.transaction.abort();
        if (lock.waitUntil>Date.now()) return done(lock.waitUntil);
        lock.errors = success ? 0 : (lock.errors || 0)+1;
        lock.waitUntil = lock.errors>=5 ? Date.now()+60000 : 0;
        if (lock.waitUntil) lock.errors=0;
        store('control').put(lock,'lock');
        done(lock.waitUntil);
      };
    });
  } finally { db.close(); }
}

async function checkPin(pin,lock,extractable=false) {
  if (lock.waitUntil > Date.now()) throw new Error('cooldown');
  const wrapping = await pinKey(pin,lock.salt);
  let key;
  try { key = await unwrap(lock.wrapped,wrapping,extractable); }
  catch (error) {
    if (!['OperationError','DataError'].includes(error.name)) throw error;
  }
  if (await countAttempt(lock.id,Boolean(key))) throw new Error('cooldown');
  if (!key) throw new Error('pin');
  return key;
}

export async function unlockJournal(pin) {
  const before = generation;
  const lock = await phoneProtection();
  const key = await checkPin(pin,lock);
  if (generation!==before) throw new Error('cancelled');
  unlocked = {id:lock.id,key};
}

// Re-encrypt all three stores and change the locking policy in a single transaction.
// Another tab or a sync that wrote since the snapshot wins; the caller can retry.
async function replaceProtection(previous,next,newKey,rotate,before) {
  const {db,key,lockId} = await vault();
  if (previous?.id!==lockId || generation!==before) throw new Error('changed');
  const converted = new Map();
  if (rotate) {
    for (const name of stores) {
      const {rows,records,version} = await snapshot(db,key,name);
      const encrypted = await Promise.all(rows.map((row,i)=>seal(newKey,name,row,records[i].id)));
      converted.set(name,{version,encrypted});
    }
  }
  const marker = await seal(newKey,'control',{id:'seal'});
  if (generation!==before) throw new Error('changed');
  await transact(db,[...stores,'control'],'readwrite',store=>{
    const control=store('control');
    const current=control.get('lock');
    current.onsuccess=()=>{
      if (current.result?.id!==lockId || generation!==before) return current.transaction.abort();
      for (const [name,{version,encrypted}] of converted) {
        const counter=control.get(name);
        counter.onsuccess=()=>{
          if ((counter.result ?? 0)!==version) return counter.transaction.abort();
          for (const entry of encrypted) store(name).put(entry);
          control.put(version+1,name);
        };
      }
      control.put(marker,'seal');
      if (next) control.put(next,'lock');
      else control.delete('lock');
    };
  });
  const interrupted=generation!==before;
  forgetVault();
  if (next && !interrupted) unlocked={id:next.id,key:newKey};
  localStorage.setItem('finance.lock.change',crypto.randomUUID());
  if (interrupted) throw new Error('changed');
}

export async function configurePin(oldPin,newPin) {
  const before=generation;
  const previous=await phoneProtection();
  if (!previous && !newPin) throw new Error('changed');
  const source=previous ? await checkPin(oldPin,previous,true)
    : await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt','decrypt']);
  if (!newPin) {
    await replaceProtection(previous,null,await deviceKey(true),true,before);
    return;
  }
  const next={...previous,id:crypto.randomUUID(),...await pinEnvelope(newPin,source),errors:0,waitUntil:0};
  const key=await unwrap(next.wrapped,await pinKey(newPin,next.salt));
  await replaceProtection(previous,next,key,!previous,before);
}

async function deviceWrappingKey(secret) {
  if (secret?.byteLength!==32) throw new Error('device');
  return crypto.subtle.importKey('raw',secret,'AES-KW',false,['wrapKey','unwrapKey']);
}

// Keep the PIN out of the system prompt. Only the encrypted envelope persists.
export async function authorizeDeviceChange(pin) {
  const before=generation;
  const previous=await phoneProtection();
  if (!previous || previous.id!==unlocked?.id) throw new Error('changed');
  const source=await checkPin(pin,previous,true);
  const expires=Date.now()+90000;
  return async (credential,secret)=>{
    if (generation!==before || Date.now()>expires) throw new Error('changed');
    const next={...previous,id:crypto.randomUUID(),errors:0,waitUntil:0};
    let key=unlocked.key;
    if (credential) {
      const wrapping=await deviceWrappingKey(secret);
      const wrapped=await crypto.subtle.wrapKey('raw',source,wrapping,'AES-KW');
      next.device={id:credential.id,salt:credential.salt,wrapped};
      key=await unwrap(wrapped,wrapping);
    } else delete next.device;
    await replaceProtection(previous,next,key,false,before);
    return next.device;
  };
}

export async function unlockWithDevice(device,secret) {
  const before=generation;
  const lock=await phoneProtection();
  if (!lock?.device || lock.device.id!==device.id) throw new Error('changed');
  const key=await unwrap(lock.device.wrapped,await deviceWrappingKey(secret));
  if (generation!==before) throw new Error('changed');
  unlocked={id:lock.id,key};
}
