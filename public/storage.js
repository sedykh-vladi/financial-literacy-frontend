let database;

function openDatabase() {
  if (database) return database;

  database = new Promise((resolve, reject) => {
    // Older tabs cannot send new records using the old payload after this upgrade.
    const request = indexedDB.open('finance-expenses', 6);
    request.onupgradeneeded = ({ oldVersion }) => {
      if (oldVersion < 6) request.result.createObjectStore('planning', { keyPath: 'id' });
      if (oldVersion < 5) request.result.createObjectStore('loans', { keyPath: 'id' });
      if (oldVersion === 0) {
        const store = request.result.createObjectStore('expenses', { keyPath: 'id' });
        store.createIndex('status', 'status');
        return;
      }

      if (oldVersion >= 3) return;
      const requestCursor = request.transaction.objectStore('expenses').openCursor();
      requestCursor.onsuccess = () => {
        const cursor = requestCursor.result;
        if (!cursor) return;
        cursor.update({ ...cursor.value, revision: 1 });
        cursor.continue();
      };
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        database = undefined;
      };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
  }).catch((error) => {
    database = undefined;
    throw error;
  });
  return database;
}

async function useStore(mode, operation, storeName = 'expenses') {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, mode);
    const request = operation(transaction.objectStore(storeName));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error ?? new Error('Storage transaction aborted'));
  });
}

export function saveLocalExpense(expense) {
  return useStore('readwrite', (store) => store.add({ ...expense, revision: 1, status: 'pending', addedAt: Date.now() }));
}

export function listLocalExpenses() {
  return useStore('readonly', (store) => store.getAll());
}

export function listPendingExpenses() {
  return useStore('readonly', (store) => store.index('status').getAll('pending'));
}

async function changeAtRevision(id, revision, change) {
  let changed = false;
  await useStore('readwrite', (store) => {
    const request = store.get(id);
    request.onsuccess = () => {
      const current = request.result;
      if (current?.revision !== revision) return;
      change(store, current);
      changed = true;
    };
    return request;
  });
  return changed;
}

export function updateLocalExpense(expense, revision) {
  return changeAtRevision(expense.id, revision, (store, current) => {
    store.put({ ...current, ...expense, revision: revision + 1, status: 'pending' });
  });
}

export function deleteLocalExpense(id, revision) {
  return changeAtRevision(id, revision, (store, current) => {
    store.put({ ...current, kind: current.kind ?? 'expense', revision: revision + 1, deleted: true, status: 'pending' });
  });
}

export function updateStatus({ id, revision }, status) {
  return changeAtRevision(id, revision, (store, current) => {
    if (current.status !== 'pending') return;
    store.put({ ...current, status });
  });
}

export function mergeServerExpenses(records) {
  return useStore('readwrite', (store) => {
    const request = store.getAll();
    request.onsuccess = () => {
      const local = new Map(request.result.map((record) => [record.id, record]));
      for (const record of records) {
        const current = local.get(record.id);
        if (current && (current.status !== 'synced' || current.revision >= record.revision)) continue;
        const synced = { ...record, status: 'synced' };
        if (!record.deleted) synced.addedAt = current?.addedAt ?? Date.parse(`${record.date}T${record.time ?? '00:00'}`);
        store.put(synced);
      }
    };
    return request;
  });
}

export async function listLoanEntries() {
  const rows = await useStore('readonly', store => store.getAll(), 'loans');
  return rows.filter(row => !row.isDeleted);
}

export function saveLoanEntry(entry) {
  return useStore('readwrite', store => store.put(entry), 'loans');
}

export function mergeLoanEntries(entries) {
  return useStore('readwrite', store => {
    for (const entry of entries) store.put({ ...entry, status: 'synced' });
    return store.count();
  }, 'loans');
}

export function listPlanning() {
  return useStore('readonly', store => store.getAll(), 'planning');
}

export function addMissingLimits(rows) {
  return useStore('readwrite', store => {
    for (const { id, amount, label } of rows) {
      const request = store.get(id);
      request.onsuccess = () => {
        if (!request.result) store.add({id, amount, label, revision:1, isDeleted:false, status:'pending'});
      };
    }
    return store.count();
  }, 'planning');
}

export function savePlanning(row) {
  return useStore('readwrite', store => {
    const request = store.get(row.id);
    request.onsuccess = () => store.put({ ...row, isDeleted: row.isDeleted ?? false,
      revision: (request.result?.revision ?? 0) + 1, status: 'pending' });
    return request;
  }, 'planning');
}

export function mergePlanning(records, status = 'synced') {
  return useStore('readwrite', store => {
    for (const row of records) {
      const request = store.get(row.id);
      request.onsuccess = () => {
        const previous = request.result;
        if (previous && (previous.revision > row.revision ||
            (previous.status === 'pending' && previous.revision !== row.revision))) return;
        store.put({ ...row, status });
      };
    }
    return store.count();
  }, 'planning');
}
