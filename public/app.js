import { categories, incomeCategories, maxCommentLength, parseRubles, subcategories, suggestCategory, suggestSubcategory, validExpense } from './expense.js';
import { deleteLocalExpense, listLocalExpenses, listPendingExpenses, saveLocalExpense, updateLocalExpense } from './storage.js';
import { SessionRequiredError, syncExpenses, syncTag } from './sync.js';

const content = document.querySelector('#app-content');
const nav = document.querySelector('.app-nav');
const loginScreen = document.querySelector('#login-screen');
const loginForm = document.querySelector('#login-form');
const loginFeedback = document.querySelector('#login-feedback');
const signOut = document.querySelector('#sign-out');
const form = document.querySelector('#expense-form');
const { kind, amount, category, subcategory, date, time, comment } = form.elements;
const formTitle = document.querySelector('#new-expense');
const historyTitle = document.querySelector('#history-title');
const screens = {
  expenses: document.querySelector('#expenses-screen'),
  history: document.querySelector('#history-screen'),
};
const navLinks = document.querySelectorAll('.app-nav a');
const save = document.querySelector('#save');
const cancelEdit = document.querySelector('#cancel-edit');
const feedback = document.querySelector('#feedback');
const historyFeedback = document.querySelector('#history-feedback');
const list = document.querySelector('#expenses');
const empty = document.querySelector('#empty');
const syncStatus = document.querySelector('#sync-status');
const connection = document.querySelector('#connection');
const offlineStatus = document.querySelector('#offline-status');
const demoStatus = document.querySelector('#demo-status');
const rubles = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB' });
const dates = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeZone: 'UTC' });
const statusLabels = {
  pending: 'Ожидает отправки',
  synced: 'Синхронизировано',
  rejected: 'Ошибка отправки',
};
const offlineAccessKey = 'finance-offline-session-expiry';
const offlineDemoKey = 'finance-offline-demo';
const localDevelopment = location.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(location.hostname);
let accessGranted = false;
let expiresOnDevice = 0;
let syncing = false;
let retryRequested = false;
let syncFailed = false;
let manualCategory = false;
let manualSubcategory = false;
let expenseHistory = [];
let renderedHistory;
let editingExpense;
let currentScreen;
const editedMoment = { date: false, time: false };

function showScreen(moveFocus = false) {
  const screen = location.hash === '#history' ? 'history' : 'expenses';
  if (screen === currentScreen) return;
  currentScreen = screen;
  for (const [name, element] of Object.entries(screens)) element.hidden = name !== screen;
  for (const link of navLinks) {
    if (link.hash === `#${screen}`) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (moveFocus) {
    window.scrollTo(0, 0);
    const heading = screen === 'history' ? historyTitle : formTitle;
    heading.focus({ preventScroll: true });
  }
}

function navigateTo(screen) {
  location.hash = screen;
  showScreen(true);
}

window.addEventListener('hashchange', () => showScreen(true));
showScreen();

function autofillMoment(keepFocused = false) {
  const now = new Date();
  const twoDigits = (number) => String(number).padStart(2, '0');
  if (!editedMoment.date && (!keepFocused || document.activeElement !== date)) {
    date.value = `${now.getFullYear()}-${twoDigits(now.getMonth() + 1)}-${twoDigits(now.getDate())}`;
  }
  if (!editedMoment.time && (!keepFocused || document.activeElement !== time)) {
    time.value = `${twoDigits(now.getHours())}:${twoDigits(now.getMinutes())}`;
  }
}

function showSubcategories() {
  const options = Object.entries(subcategories[category.value]);
  subcategory.replaceChildren(new Option('Без подкатегории', ''), ...options.map(([value, label]) => new Option(label, value)));
  subcategory.value = suggestSubcategory(expenseHistory, category.value);
}

function autofillCategories() {
  if (manualSubcategory) return;
  if (!manualCategory) category.value = suggestCategory(expenseHistory, kind.value);
  showSubcategories();
}

function configureKind() {
  const income = kind.value === 'income';
  const choices = income ? incomeCategories : categories;
  category.replaceChildren(...Object.entries(choices).map(([value, label]) => new Option(label, value)));
  formTitle.textContent = income ? 'Новый доход' : 'Новый расход';
  save.textContent = income ? 'Записать доход' : 'Записать расход';
  comment.placeholder = income ? 'Например, премия за ноябрь' : 'Например, хлеб и молоко';
  manualCategory = false;
  manualSubcategory = false;
  autofillCategories();
}
kind.addEventListener('change', () => {
  configureKind();
  setFeedback(feedback, '');
});
configureKind();
comment.maxLength = maxCommentLength;
autofillMoment();

category.addEventListener('change', () => {
  manualCategory = true;
  manualSubcategory = false;
  showSubcategories();
});
subcategory.addEventListener('change', () => { manualSubcategory = true; });
for (const field of [date, time]) {
  field.addEventListener('input', () => { editedMoment[field.name] = true; });
}

function textElement(tag, className, value) {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = value;
  return element;
}

function renderExpense(expense) {
  const item = document.createElement('li');
  const description = document.createElement('div');
  description.className = 'expense-description';
  const income = expense.kind === 'income';
  const categoryLabel = (income ? incomeCategories : categories)[expense.category];
  const subcategoryLabel = subcategories[expense.category]?.[expense.subcategory];
  const dayLabel = dates.format(new Date(expense.date));
  const amountLabel = (income ? '+' : '−') + rubles.format(expense.amount / 100);
  description.append(
    textElement('strong', 'category-name', subcategoryLabel ? `${categoryLabel} · ${subcategoryLabel}` : categoryLabel),
    textElement('span', 'muted expense-date', expense.time ? `${dayLabel}, ${expense.time}` : dayLabel),
  );
  if (expense.comment) description.append(textElement('p', 'expense-comment', expense.comment));

  const menu = document.createElement('details');
  menu.className = 'expense-menu';
  menu.dataset.id = expense.id;
  const toggle = document.createElement('summary');
  toggle.className = 'expense-menu-toggle';
  toggle.setAttribute('aria-label', `Действия с операцией «${categoryLabel}» на ${amountLabel}`);
  const dots = textElement('span', 'expense-menu-icon', '⋯');
  dots.setAttribute('aria-hidden', 'true');
  toggle.append(dots);

  const actions = document.createElement('div');
  actions.className = 'expense-actions';
  for (const [action, label] of [['edit', 'Изменить'], ['delete', 'Удалить']]) {
    const button = textElement('button', 'expense-action', label);
    button.type = 'button';
    button.dataset.action = action;
    actions.append(button);
  }
  menu.append(toggle, actions);

  const values = document.createElement('div');
  values.append(
    textElement('strong', 'expense-amount', amountLabel),
    textElement('span', `expense-status ${expense.status}`, statusLabels[expense.status]),
  );
  const details = document.createElement('div');
  details.className = 'expense-details';
  details.append(values, menu);
  item.append(description, details);
  return item;
}

function renderHistory() {
  const openMenu = list.querySelector('.expense-menu[open]');
  const focused = document.activeElement;
  list.replaceChildren(...expenseHistory.map(renderExpense));
  if (!openMenu) return;

  const menu = list.querySelector(`.expense-menu[data-id="${CSS.escape(openMenu.dataset.id)}"]`);
  if (!menu) return;
  menu.open = true;
  if (openMenu.contains(focused)) {
    const control = focused.dataset.action ? `[data-action="${focused.dataset.action}"]` : 'summary';
    menu.querySelector(control).focus({ preventScroll: true });
  }
}

async function showExpenses() {
  if (!accessGranted) return;
  const expenses = await listLocalExpenses();
  if (!accessGranted) return;
  expenseHistory = expenses.filter((expense) => !expense.deleted);
  expenseHistory.sort((a, b) => b.date.localeCompare(a.date)
    || (b.time ?? '').localeCompare(a.time ?? '') || b.addedAt - a.addedAt);
  const historyView = JSON.stringify(expenseHistory);
  if (historyView !== renderedHistory) {
    renderHistory();
    renderedHistory = historyView;
  }
  empty.hidden = expenseHistory.length > 0;
  empty.textContent = 'Здесь появятся записанные операции.';

  const pending = expenses.filter((expense) => expense.status === 'pending').length;
  const failedDeletion = expenses.some((expense) => expense.deleted && expense.status === 'rejected');
  let nextStatus = '';
  if (failedDeletion) nextStatus = 'Не удалось синхронизировать удаление.';
  else if (pending && syncFailed && navigator.onLine) nextStatus = 'Сервер недоступен. Повторим автоматически.';
  else if (pending) nextStatus = `Ожидают отправки: ${pending}`;
  if (syncStatus.textContent !== nextStatus) syncStatus.textContent = nextStatus;
}

function reportReadError() {
  empty.hidden = false;
  empty.textContent = 'Не удалось прочитать операции с устройства.';
}

async function requestSync() {
  if (!accessGranted || !navigator.onLine) return;
  if (syncing) {
    retryRequested = true;
    return;
  }
  syncing = true;

  try {
    do {
      retryRequested = false;
      try {
        await syncExpenses();
        syncFailed = false;
      } catch (error) {
        if (error instanceof SessionRequiredError) {
          lockAccess('Войдите снова, чтобы продолжить синхронизацию.');
          return;
        }
        syncFailed = true;
      }
      await showExpenses();
    } while (retryRequested && navigator.onLine);
  } catch {
    reportReadError();
  } finally {
    syncing = false;
  }
}

async function registerBackgroundSync() {
  const registration = await navigator.serviceWorker?.getRegistration();
  if (registration?.active && registration.sync && (await listPendingExpenses()).length > 0) {
    await registration.sync.register(syncTag);
  }
}

function showConnection() {
  connection.dataset.online = String(navigator.onLine);
  connection.textContent = navigator.onLine ? 'В сети' : 'Без интернета';
}

function showOfflineReadiness() {
  if (!navigator.serviceWorker.controller) return;
  offlineStatus.textContent = 'Приложение готово к работе без интернета.';
  if (accessGranted) void registerBackgroundSync().catch(() => {});
}

function setFeedback(element, message, error = false) {
  element.dataset.error = String(error);
  element.textContent = message;
}

function lockAccess(message = '') {
  accessGranted = false;
  expiresOnDevice = 0;
  localStorage.removeItem(offlineAccessKey);
  localStorage.removeItem(offlineDemoKey);
  content.hidden = true;
  nav.hidden = true;
  signOut.hidden = true;
  demoStatus.hidden = true;
  save.disabled = true;
  expenseHistory = [];
  renderedHistory = undefined;
  list.replaceChildren();
  resetForm();
  setFeedback(feedback, '');
  setFeedback(historyFeedback, '');
  loginScreen.hidden = false;
  setFeedback(loginFeedback, message);
}

async function grantAccess(expiresAt, demo = false) {
  accessGranted = true;
  expiresOnDevice = expiresAt ?? 0;
  if (expiresAt) {
    localStorage.setItem(offlineAccessKey, String(expiresAt));
    localStorage.removeItem(offlineDemoKey);
  }
  if (demo) {
    localStorage.setItem(offlineDemoKey, '1');
    localStorage.removeItem(offlineAccessKey);
  }
  loginScreen.hidden = true;
  content.hidden = false;
  nav.hidden = false;
  signOut.hidden = !expiresAt;
  demoStatus.hidden = !demo;

  await showExpenses();
  if (!accessGranted) return;
  autofillCategories();
  save.disabled = false;
  scheduleSync();
}

async function restoreAccess() {
  if (localDevelopment) return grantAccess();
  const cachedExpiry = Number(localStorage.getItem(offlineAccessKey));
  const cachedDemo = localStorage.getItem(offlineDemoKey) === '1';
  let session;
  try {
    const response = await fetch('/api/session', { signal: AbortSignal.timeout(3500) });
    if (!response.ok) throw new Error('Session status is unavailable');
    session = await response.json();
  } catch {
    if (cachedDemo) return grantAccess(undefined, true);
    if (cachedExpiry > Date.now()) return grantAccess(cachedExpiry);
    lockAccess('Для первого входа подключитесь к интернету.');
    return;
  }
  if (session.demo === true && !session.required && session.authenticated) return grantAccess(undefined, true);
  if (session.required && session.authenticated && session.expiresAt > Date.now()) return grantAccess(session.expiresAt);
  lockAccess();
}

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const submit = loginForm.querySelector('button');
  submit.disabled = true;
  setFeedback(loginFeedback, '');
  try {
    const response = await fetch('/api/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: loginForm.elements.password.value }),
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 401) return setFeedback(loginFeedback, 'Неверный пароль.', true);
    if (response.status === 429) return setFeedback(loginFeedback, 'Подождите минуту и попробуйте снова.', true);
    if (!response.ok) throw new Error('Login failed');
    const { expiresAt } = await response.json();
    if (!(expiresAt > Date.now())) throw new Error('Invalid session expiry');
    loginForm.reset();
    await grantAccess(expiresAt);
  } catch {
    setFeedback(loginFeedback, 'Не удалось войти. Проверьте подключение и повторите попытку.', true);
  } finally {
    submit.disabled = false;
  }
});

signOut.addEventListener('click', async () => {
  signOut.disabled = true;
  try {
    const response = await fetch('/api/session', { method: 'DELETE', signal: AbortSignal.timeout(10_000) });
    if (!response.ok) throw new Error('Logout failed');
    lockAccess('Вы вышли из аккаунта.');
  } catch {
    offlineStatus.textContent = 'Для выхода подключитесь к интернету и попробуйте снова.';
  } finally {
    signOut.disabled = false;
  }
});

window.addEventListener('storage', (event) => {
  if (event.key === offlineAccessKey && !event.newValue && accessGranted && expiresOnDevice) lockAccess();
});

function resetForm() {
  editingExpense = undefined;
  const previousKind = kind.value;
  form.reset();
  kind.value = previousKind;
  kind.disabled = false;
  configureKind();
  cancelEdit.hidden = true;
  time.required = true;
  editedMoment.date = false;
  editedMoment.time = false;
  manualCategory = false;
  manualSubcategory = false;
  autofillMoment();
  autofillCategories();
}

function editExpense(expense) {
  editingExpense = expense;
  kind.value = expense.kind ?? 'expense';
  kind.disabled = true;
  configureKind();
  formTitle.textContent = kind.value === 'income' ? 'Редактировать доход' : 'Редактировать расход';
  save.textContent = 'Сохранить изменения';
  cancelEdit.hidden = false;
  amount.value = (expense.amount / 100).toFixed(2).replace('.', ',');
  category.value = expense.category;
  showSubcategories();
  subcategory.value = expense.subcategory ?? '';
  date.value = expense.date;
  time.value = expense.time ?? '';
  time.required = Boolean(expense.time);
  comment.value = expense.comment ?? '';
  editedMoment.date = true;
  editedMoment.time = true;
  setFeedback(feedback, '');
  navigateTo('expenses');
  amount.focus();
}

function scheduleSync() {
  void registerBackgroundSync().catch(() => {});
  void requestSync();
}

cancelEdit.addEventListener('click', () => {
  resetForm();
  setFeedback(feedback, '');
  navigateTo('history');
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (save.disabled) return;
  autofillMoment();
  const editing = editingExpense;
  const expense = {
    kind: kind.value,
    id: editing?.id ?? crypto.randomUUID(),
    amount: parseRubles(amount.value),
    category: category.value,
    subcategory: subcategory.value || null,
    date: date.value,
    time: time.value || null,
    comment: comment.value.trim() || null,
  };
  if (!validExpense(expense)) {
    const message = expense.amount === null
      ? 'Введите сумму больше нуля с точностью до двух знаков после запятой.'
      : 'Проверьте категорию, дату, время и комментарий.';
    setFeedback(feedback, message, true);
    if (expense.amount === null) amount.focus();
    return;
  }

  save.disabled = true;
  cancelEdit.disabled = true;
  try {
    if (editing) {
      if (!(await updateLocalExpense(expense, editing.revision))) {
        setFeedback(feedback, 'Операция уже изменена. Откройте актуальную запись в истории.', true);
        return;
      }
    } else {
      await saveLocalExpense(expense);
    }
    await showExpenses().catch(reportReadError);
    resetForm();
    if (editing) {
      setFeedback(feedback, '');
      setFeedback(historyFeedback, 'Изменения сохранены на устройстве.');
      navigateTo('history');
    } else {
      setFeedback(feedback, expense.kind === 'income' ? 'Доход записан на устройстве.' : 'Расход записан на устройстве.');
      amount.focus();
    }
    scheduleSync();
  } catch {
    setFeedback(feedback, 'Не удалось сохранить операцию на устройстве. Повторите попытку.', true);
  } finally {
    save.disabled = false;
    cancelEdit.disabled = false;
  }
});

function closeExpenseMenu(menu) {
  menu.open = false;
  menu.querySelector('summary').focus();
}

document.addEventListener('click', (event) => {
  const activeMenu = event.target.closest('.expense-menu');
  for (const menu of list.querySelectorAll('.expense-menu[open]')) {
    if (menu !== activeMenu) menu.open = false;
  }
});

list.addEventListener('keydown', (event) => {
  const menu = event.target.closest('.expense-menu[open]');
  if (event.key === 'Escape' && menu) {
    event.preventDefault();
    closeExpenseMenu(menu);
  }
});

list.addEventListener('click', async (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button || save.disabled) return;
  const menu = button.closest('.expense-menu');
  const expense = expenseHistory.find((record) => record.id === menu.dataset.id);
  if (!expense) return;
  closeExpenseMenu(menu);
  if (button.dataset.action === 'edit') {
    editExpense(expense);
    return;
  }
  if (!window.confirm(expense.kind === 'income' ? 'Удалить этот доход?' : 'Удалить этот расход?')) return;

  button.disabled = true;
  try {
    if (!(await deleteLocalExpense(expense.id, expense.revision))) {
      await showExpenses().catch(reportReadError);
      setFeedback(historyFeedback, 'Операция уже изменена. Проверьте актуальную запись в истории.', true);
      return;
    }
    await showExpenses().catch(reportReadError);
    if (editingExpense?.id === expense.id) {
      resetForm();
      setFeedback(feedback, '');
    }
    setFeedback(historyFeedback, 'Операция удалена на устройстве.');
    scheduleSync();
  } catch {
    setFeedback(historyFeedback, 'Не удалось удалить операцию на устройстве. Повторите попытку.', true);
  } finally {
    button.disabled = false;
  }
});

window.addEventListener('online', () => {
  showConnection();
  void requestSync();
});
window.addEventListener('offline', () => {
  showConnection();
  void showExpenses().catch(reportReadError);
});
window.addEventListener('pageshow', (event) => {
  if (event.persisted) void requestSync();
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    autofillMoment(true);
    void requestSync();
  }
});
setInterval(() => {
  if (document.hidden) return;
  if (expiresOnDevice && expiresOnDevice <= Date.now()) lockAccess('Срок входа истёк. Войдите снова.');
  autofillMoment(true);
  if (!syncing) void requestSync();
}, 10_000);

showConnection();
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', (event) => {
    if (event.data?.type === 'expenses-changed') void showExpenses().catch(reportReadError);
  });
  navigator.serviceWorker.addEventListener('controllerchange', showOfflineReadiness);
  showOfflineReadiness();
  void navigator.serviceWorker.register('/sw.js', { type: 'module' }).catch(() => {
    if (!navigator.serviceWorker.controller) offlineStatus.textContent = 'Офлайн-открытие пока недоступно.';
  });
}

if (typeof crypto.randomUUID === 'function') {
  void restoreAccess().catch(reportReadError);
} else {
  lockAccess('Откройте приложение через HTTPS.');
}
