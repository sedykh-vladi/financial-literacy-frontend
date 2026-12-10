import { listPendingExpenses, updateStatus } from './storage.js';

export const syncTag = 'sync-expenses';

export async function syncExpenses() {
  for (const expense of await listPendingExpenses()) {
    const { id, revision, deleted, amount, category, date, time, subcategory, comment } = expense;
    const mutation = deleted
      ? { id, revision, deleted: true }
      : { id, revision, amount, category, date, time, subcategory, comment };
    const response = await fetch('/api/expenses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(mutation),
      signal: AbortSignal.timeout(10_000),
    });

    if (response.status === 400 || response.status === 409) {
      await updateStatus(expense, 'rejected');
      continue;
    }
    if (!response.ok || (await response.json()).id !== id) {
      throw new Error('Expense was not confirmed');
    }
    await updateStatus(expense, 'synced');
  }
}
