import { listLoanEntries, mergeLoanEntries, saveLoanEntry, listPendingExpenses, mergeServerExpenses, updateStatus } from './storage.js';

export const syncTag = 'sync-expenses';

export class SessionRequiredError extends Error {}

export async function syncExpenses() {
  for (const expense of await listPendingExpenses()) {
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
      signal: AbortSignal.timeout(10_000),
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
    const response = await fetch(`/api/${kind}-changes`, { signal: AbortSignal.timeout(10_000) });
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
      body: JSON.stringify(entry), signal: AbortSignal.timeout(10000),
    });
    if (response.status === 401) throw new SessionRequiredError();
    if ([400, 409].includes(response.status)) await saveLoanEntry({ ...entry, status: 'rejected' });
    else if (!response.ok || (await response.json()).id !== entry.id) throw new Error('Loan sync failed');
    else await saveLoanEntry({ ...entry, status: 'synced' });
  }
  const response = await fetch('/api/loan-entries', { signal: AbortSignal.timeout(10000) });
  if (response.status === 401) throw new SessionRequiredError();
  if (!response.ok) throw new Error('Loan history unavailable');
  await mergeLoanEntries(await response.json());
}
