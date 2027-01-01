import { changeRows, readRows } from './vault.js';

export function saveLocalExpense(expense) {
  return changeRows('expenses',(rows,put)=>{
    if (rows.has(expense.id)) throw new Error('Duplicate transaction');
    put({...expense, revision:1, status:'pending', addedAt:Date.now()});
  },expense.id);
}

export function listLocalExpenses() {
  return readRows('expenses');
}

export function listPendingExpenses() {
  return readRows('expenses',{pending:true});
}

function changeAtRevision(id,revision,change) {
  return changeRows('expenses',(rows,put)=>{
    const current = rows.get(id);
    if (!current || current.revision !== revision) return false;
    const next = change(current);
    if (!next) return false;
    put(next);
    return true;
  },id);
}

export function updateLocalExpense(expense, revision) {
  return changeAtRevision(expense.id,revision,current=>({
    ...current,...expense,revision:revision+1,status:'pending',
  }));
}

export function deleteLocalExpense(id, revision) {
  return changeAtRevision(id,revision,current=>({
    ...current,kind:current.kind ?? 'expense',revision:revision+1,deleted:true,status:'pending',
  }));
}

export function updateStatus({ id, revision }, status) {
  return changeAtRevision(id,revision,current=>current.status==='pending' && {...current,status});
}

export function mergeServerExpenses(records) {
  if (!records.length) return;
  return changeRows('expenses',(local,put)=>{
    for (const record of records) {
      const current = local.get(record.id);
      if (current && (current.status !== 'synced' || current.revision >= record.revision)) continue;
      const synced = { ...record, status:'synced' };
      if (!record.deleted) synced.addedAt = current?.addedAt ?? Date.parse(record.date+'T'+(record.time ?? '00:00'));
      put(synced);
    }
  });
}

export async function listLoanEntries() {
  return (await readRows('loans')).filter(row=>!row.isDeleted);
}

export function saveLoanEntry(entry) {
  return changeRows('loans',(_,put)=>{ put(entry); },entry.id);
}

export function mergeLoanEntries(entries) {
  if (!entries.length) return;
  return changeRows('loans',(local,put)=>{
    for (const entry of entries) {
      const previous = local.get(entry.id);
      if (previous?.status==='pending') continue;
      if (previous?.status==='synced' && Boolean(previous.isDeleted)===Boolean(entry.isDeleted)) continue;
      put({...entry,status:'synced'});
    }
  });
}

export async function listPlanning() {
  // Sync sends parent categories before their children, independent of encrypted storage keys.
  return (await readRows('planning')).sort((a,b)=>indexedDB.cmp(a.id,b.id));
}

export function addMissingLimits(rows) {
  return changeRows('planning',(local,put)=>{
    for (const {id,amount,label} of rows) {
      if (!local.has(id)) put({id,amount,label,revision:1,isDeleted:false,status:'pending'});
    }
  });
}

export function savePlanning(row) {
  return changeRows('planning',(local,put)=>{
    put({...row,isDeleted:row.isDeleted ?? false,revision:(local.get(row.id)?.revision ?? 0)+1,status:'pending'});
  });
}

export function mergePlanning(records, status = 'synced') {
  if (!records.length) return;
  return changeRows('planning',(local,put)=>{
    for (const row of records) {
      const previous = local.get(row.id);
      if (previous && (previous.revision > row.revision ||
          (previous.status === 'pending' && previous.revision !== row.revision) ||
          (previous.status === status && previous.revision === row.revision))) continue;
      put({...row,status});
    }
  });
}
