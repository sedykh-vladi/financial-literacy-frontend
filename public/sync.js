import { listPlanning, mergePlanning, listLoanEntries, mergeLoanEntries, saveLoanEntry, listPendingExpenses, mergeServerExpenses, updateStatus } from './storage.js';

export const syncTag = 'sync-expenses';

export class SessionRequiredError extends Error {}

export async function syncExpenses(signal) {
  function requestSignal() {
    if (signal?.aborted) throw signal.reason;
    const timeout = AbortSignal.timeout(10_000);
    return signal && AbortSignal.any ? AbortSignal.any([signal,timeout]) : timeout;
  }
  const pendingTransactions = await listPendingExpenses();
  // IndexedDB returns keys in order, so categories precede subcategories and plans.
  for (const { status, ...row } of await listPlanning()) {
    if (status !== 'pending') continue;
    const result = await fetch('/api/planning', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(row), signal: requestSignal(),
    });
    if (result.status === 401) throw new SessionRequiredError();
    if ([400, 409].includes(result.status)) await mergePlanning([row], 'rejected');
    else if (!result.ok || (await result.json()).id !== row.id) throw new Error('Planning sync failed');
    else await mergePlanning([row]);
  }
  const planning = await fetch('/api/planning', { signal: requestSignal() });
  if (planning.status === 401) throw new SessionRequiredError();
  if (!planning.ok) throw new Error('Planning unavailable');
  await mergePlanning(await planning.json());

  for (const expense of pendingTransactions) {
    const { id, revision, deleted, amount, category, date, time, subcategory, comment } = expense;
    const mutation = { id, revision, amount, category, date, time, subcategory, comment };
    if (deleted) {
      mutation.isDeleted = true;
      mutation.deleted = true; // Older API versions use this field.
    }
    const response = await fetch(expense.kind === 'income' ? '/api/incomes' : '/api/expenses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(mutation),
      signal: requestSignal(),
    });

    if (response.status === 401) throw new SessionRequiredError();
    if (response.status === 400 || response.status === 409) {
      await updateStatus(expense, 'rejected');
      continue;
    }
    if (!response.ok || (await response.json()).id !== id) {
      throw new Error('Expense was not confirmed');
    }
    await updateStatus(expense, 'synced');
  }

  for (const kind of ['expense', 'income']) {
    const response = await fetch(`/api/${kind}-changes`, { signal: requestSignal() });
    if (response.status === 401) throw new SessionRequiredError();
    if (!response.ok) throw new Error('Transaction history was not received');
    const records = await response.json();
    await mergeServerExpenses(records.map(record => ({ ...record, kind })));
  }

  const entries = await listLoanEntries();
  const pending = entries.filter(entry => entry.status === 'pending');
  pending.sort((a, b) => Number(Boolean(a.loanId)) - Number(Boolean(b.loanId)));
  for (const { status, ...entry } of pending) {
    const response = await fetch('/api/loan-entries', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry), signal: requestSignal(),
    });
    if (response.status === 401) throw new SessionRequiredError();
    if ([400, 409].includes(response.status)) await saveLoanEntry({ ...entry, status: 'rejected' });
    else if (!response.ok || (await response.json()).id !== entry.id) throw new Error('Loan sync failed');
    else await saveLoanEntry({ ...entry, status: 'synced' });
  }
  const response = await fetch('/api/loan-changes', { signal: requestSignal() });
  if (response.status === 401) throw new SessionRequiredError();
  if (!response.ok) throw new Error('Loan history unavailable');
  await mergeLoanEntries(await response.json());
}
