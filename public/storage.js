let database;

function openDatabase() {
  if (database) return database;

  database = new Promise((resolve, reject) => {
    // Older tabs cannot send new records using the old payload after this upgrade.
    const request = indexedDB.open('finance-expenses', 4);
    request.onupgradeneeded = ({ oldVersion }) => {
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

async function useStore(mode, operation) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('expenses', mode);
    const request = operation(transaction.objectStore('expenses'));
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
  return changeAtRevision(id, revision, (store) => {
    store.put({ id, kind: current.kind ?? 'expense', revision: revision + 1, deleted: true, status: 'pending' });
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
