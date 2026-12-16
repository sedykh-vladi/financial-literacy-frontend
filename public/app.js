import { setupLoans } from './loans.js';
import { categories, incomeCategories, maxCommentLength, parseRubles, subcategories, suggestCategory, suggestSubcategory, validExpense } from './expense.js';
import { listLoanEntries, deleteLocalExpense, listLocalExpenses, listPendingExpenses, saveLocalExpense, updateLocalExpense } from './storage.js';
import { SessionRequiredError, syncExpenses, syncTag } from './sync.js';

const content = document.querySelector('#app-content');
const nav = document.querySelector('.app-nav');
const loginScreen = document.querySelector('#login-screen');
const loginForm = document.querySelector('#login-form');
const loginFeedback = document.querySelector('#login-feedback');
const signOut = document.querySelector('#sign-out');
const form = document.querySelector('#expense-form');
const { amount, category, subcategory, date, time, comment } = form.elements;
const formTitle = document.querySelector('#new-expense');
const chartsScreen = document.querySelector('#charts-screen');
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
const transactionCard = document.querySelector('#transaction-card');
const editor = document.querySelector('#transaction-editor');
const editorHome = form.parentElement;
const cardActions = document.querySelector('#transaction-actions');
const actionToggle = cardActions.querySelector('summary');
const backForm = document.querySelector('#transaction-back');
const editButton = document.querySelector('#edit-transaction');
const transactionFields = document.querySelector('#transaction-fields');
const empty = document.querySelector('#empty');
const syncStatus = document.querySelector('#sync-status');
const connection = document.querySelector('#connection');
const offlineStatus = document.querySelector('#offline-status');
const demoStatus = document.querySelector('#demo-status');
const rubles = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB' });
const dates = new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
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
const renderLoans = setupLoans(scheduleSync);
let currentScreen;
let formKind = 'expense';
const editedMoment = { date: false, time: false };

function showScreen(moveFocus = false) {
  const route = location.hash.slice(1);
  const screen = ['history', 'incomes', 'loans', 'charts'].includes(route) ? route : 'expenses';
  if (screen === currentScreen) return;
  currentScreen = screen;
  if (transactionCard.open && screen !== 'history') transactionCard.close();
  screens.history.hidden = screen !== 'history';
  document.querySelector('#loans-screen').hidden = screen !== 'loans';
  chartsScreen.hidden = screen !== 'charts';
  screens.expenses.hidden = screen !== 'expenses' && screen !== 'incomes';
  const nextKind = screen === 'incomes' ? 'income' : 'expense';
  if (!screens.expenses.hidden && nextKind !== formKind) {
    formKind = nextKind;
    resetForm();
    setFeedback(feedback, '');
  }
  for (const link of navLinks) {
    if (link.hash === `#${screen}`) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (moveFocus) {
    window.scrollTo(0, 0);
    const heading = content.querySelector('.app-screen:not([hidden]) h1');
    heading.focus({ preventScroll: true });
  }
}

function navigateTo(screen) {
  location.hash = screen;
  showScreen(true);
}

function createChart(kind, title, choices) {
  const chart = document.querySelector('#chart-template').content.firstElementChild.cloneNode(true);
  chart.querySelector('h2').textContent = title;
  chart.setAttribute('aria-label', title);
  const from = chart.querySelector('[name=from]');
  const to = chart.querySelector('[name=to]');
  const choice = chart.querySelector('select');
  const split = chart.querySelector('[role=switch]');
  const ring = chart.querySelector('.chart-ring');
  const legend = chart.querySelector('ul');
  const message = chart.querySelector('.chart-empty');
  for (const [key, label] of Object.entries(choices)) choice.add(new Option(label, key));

  const presets = chart.querySelectorAll('[data-months]');
  const navigation = chart.querySelector('.period-nav');
  const [previous, next] = navigation.querySelectorAll('button');
  let months = 0;

  function selectPeriod(size) {
    months = size;
    navigation.hidden = !size;
    for (const button of presets) {
      button.setAttribute('aria-pressed', String(Number(button.dataset.months) === size));
    }
  }

  function showPeriod(year, month) {
    const start = new Date(Date.UTC(year, month, 1));
    const end = new Date(Date.UTC(year, month + months, 0));
    from.value = start.toISOString().slice(0, 10);
    to.value = end.toISOString().slice(0, 10);
    const startYear = start.getUTCFullYear();
    let label = String(startYear);
    if (months === 1) label = start.toLocaleDateString('ru-RU', { month: 'long', timeZone: 'UTC' }) + ' ' + startYear;
    if (months === 3) label = (start.getUTCMonth() / 3 + 1) + ' квартал ' + startYear;
    navigation.querySelector('strong').textContent = label;
    draw();
  }

  for (const button of presets) {
    button.addEventListener('click', () => {
      selectPeriod(Number(button.dataset.months));
      if (!months) {
        from.value = to.value = '';
        draw();
        return;
      }
      const today = new Date();
      showPeriod(today.getFullYear(), Math.floor(today.getMonth() / months) * months);
    });
  }

  function shiftPeriod(direction) {
    const start = from.valueAsDate;
    showPeriod(start.getUTCFullYear(), start.getUTCMonth() + direction * months);
  }
  previous.addEventListener('click', () => shiftPeriod(-1));
  next.addEventListener('click', () => shiftPeriod(1));

  function draw() {
    const totals = new Map();
    let total = 0;
    for (const row of expenseHistory) {
      if ((row.kind ?? 'expense') !== kind || (from.value && row.date < from.value)
          || (to.value && row.date > to.value) || (choice.value && row.category !== choice.value)) continue;
      let label = choices[row.category];
      if (split.checked) {
        const detail = subcategories[row.category]?.[row.subcategory] ?? 'Без подкатегории';
        label = choice.value ? detail : `${label} · ${detail}`;
      }
      totals.set(label, (totals.get(label) ?? 0) + row.amount);
      total += row.amount;
    }
    ring.hidden = !total;
    message.hidden = total > 0;
    legend.replaceChildren();
    if (!total) {
      message.textContent = from.value && to.value && from.value > to.value
        ? 'Дата начала позже даты окончания.' : 'За выбранный период нет операций.';
      return;
    }
    ring.querySelector('strong').textContent = rubles.format(total / 100);
    const stops = [];
    let accumulated = 0;
    const groups = [...totals].sort((a, b) => b[1] - a[1]);
    for (const [label, sum] of groups) {
      const hue = (kind === 'income' ? 155 : 14) + stops.length * 137.5;
      const color = `hsl(${hue}, 52%, 43%)`;
      const start = accumulated / total * 100;
      accumulated += sum;
      stops.push(`${color} ${start}% ${accumulated / total * 100}%`);
      const item = document.createElement('li');
      item.style.setProperty('--slice', color);
      const share = (sum / total).toLocaleString('ru-RU', { style: 'percent', maximumFractionDigits: 1 });
      item.append(textElement('span', '', label), textElement('span', 'muted', share),
        textElement('strong', '', rubles.format(sum / 100)));
      legend.append(item);
    }
    ring.style.background = `conic-gradient(${stops.join(', ')})`;
  }

  chart.addEventListener('input', event => {
    if (event.target === from || event.target === to) selectPeriod(from.value || to.value ? null : 0);
    if (event.target === choice) split.checked = Boolean(choice.value);
    draw();
  });
  chartsScreen.querySelector('.charts-grid').append(chart);
  draw();
  return draw;
}

const charts = [
  createChart('expense', 'Расходы', categories),
  createChart('income', 'Доходы', incomeCategories),
];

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
  if (subcategory.disabled) return;
  const options = Object.entries(subcategories[category.value]);
  subcategory.replaceChildren(new Option('Без подкатегории', ''), ...options.map(([value, label]) => new Option(label, value)));
  subcategory.value = suggestSubcategory(expenseHistory, category.value);
}

function autofillCategories() {
  if (manualSubcategory) return;
  if (!manualCategory) category.value = suggestCategory(expenseHistory, formKind);
  showSubcategories();
}

function configureKind() {
  const income = formKind === 'income';
  subcategory.disabled = income;
  subcategory.hidden = income;
  subcategory.labels[0].hidden = income;
  const choices = income ? incomeCategories : categories;
  category.replaceChildren(...Object.entries(choices).map(([value, label]) => new Option(label, value)));
  formTitle.textContent = income ? 'Новый доход' : 'Новый расход';
  save.textContent = income ? 'Записать доход' : 'Записать расход';
  comment.placeholder = income ? 'Например, премия за ноябрь' : 'Например, хлеб и молоко';
  manualCategory = false;
  manualSubcategory = false;
  autofillCategories();
}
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

function formatTransaction(expense) {
  const income = expense.kind === 'income';
  return {
    type: income ? 'Доход' : 'Расход',
    categoryLabel: (income ? incomeCategories : categories)[expense.category],
    subcategoryLabel: subcategories[expense.category]?.[expense.subcategory],
    dayLabel: dates.format(new Date(expense.date)),
    amountLabel: (income ? '+' : '−') + rubles.format(expense.amount / 100),
    amountClass: income ? 'expense-amount credit' : 'expense-amount debit',
  };
}

function renderTransactionCard(expense) {
  const view = formatTransaction(expense);
  const fields = [
    ['Тип операции', view.type], ['Сумма', view.amountLabel, view.amountClass],
    ['Дата', view.dayLabel], ['Время', expense.time || 'Не указано'],
    ['Категория', view.categoryLabel],
  ];
  if (expense.kind !== 'income' || view.subcategoryLabel) {
    fields.push(['Подкатегория', view.subcategoryLabel || 'Не указана']);
  }
  fields.push(['Комментарий', expense.comment || 'Без комментария'], ['Синхронизация', statusLabels[expense.status]]);
  transactionFields.replaceChildren(...fields.flatMap(([label, value, className = '']) =>
    [textElement('dt', '', label), textElement('dd', className, value)]));
}

function renderExpense(expense) {
  const item = document.createElement('tr');
  const description = document.createElement('td');
  description.className = 'expense-description';
  const { type, categoryLabel, subcategoryLabel, dayLabel, amountLabel, amountClass } = formatTransaction(expense);
  item.dataset.id = expense.id;
  const open = textElement('button', 'transaction-link', subcategoryLabel ? `${categoryLabel} · ${subcategoryLabel}` : categoryLabel);
  open.type = 'button';
  open.setAttribute('aria-haspopup', 'dialog');
  open.setAttribute('aria-label', `Открыть операцию «${categoryLabel}» на ${amountLabel}`);
  description.append(open);

  const values = document.createElement('td');
  values.append(
    textElement('strong', amountClass, amountLabel),
    textElement('span', `expense-status ${expense.status}`, statusLabels[expense.status]),
  );
  item.append(textElement('td', 'history-date', dayLabel),
    textElement('td', 'history-time', expense.time || '—'),
    textElement('td', '', type), description, values);
  return item;
}

const filters = document.querySelector('#history-filters');
const fields = filters.elements;

function refreshCategoryFilter() {
  const previous = fields.category.value;
  const options = fields.kind.value === 'income' ? incomeCategories
    : fields.kind.value === 'expense' ? categories : { ...categories, ...incomeCategories };
  fields.category.replaceChildren(new Option('Все категории', ''),
    ...Object.entries(options).map(([id, label]) => new Option(label, id)));
  if (Object.hasOwn(options, previous)) fields.category.value = previous;
}

function amountBound(value, fallback) {
  const input = value.trim();
  if (!input) return fallback;
  if (/^0+(?:[.,]0{1,2})?$/.test(input)) return 0;
  return parseRubles(input);
}

refreshCategoryFilter();
filters.addEventListener('input', event => {
  if (event.target === fields.kind) refreshCategoryFilter();
  renderHistory();
});
filters.addEventListener('submit', event => event.preventDefault());
filters.addEventListener('reset', event => {
  event.preventDefault();
  for (const field of filters.querySelectorAll('input, select')) {
    if (field.tagName === 'SELECT') field.selectedIndex = 0;
    else field.value = '';
  }
  refreshCategoryFilter();
  renderHistory();
});

function renderHistory() {
  const from = fields.from.value;
  const to = fields.to.value;
  const min = amountBound(fields.minAmount.value, 0);
  const max = amountBound(fields.maxAmount.value, Infinity);
  let error = '';
  if (from && to && from > to) error = 'Начало периода должно быть раньше окончания или совпадать с ним.';
  else if (min === null || max === null) error = 'Введите сумму в рублях с точностью до копеек.';
  else if (min > max) error = 'Минимальная сумма превышает максимальную.';
  const rows = error ? [] : expenseHistory.filter(row =>
    (!from || row.date >= from) && (!to || row.date <= to) && row.amount >= min && row.amount <= max
    && (!fields.kind.value || (row.kind ?? 'expense') === fields.kind.value)
    && (!fields.category.value || row.category === fields.category.value));
  // expenseHistory already uses newest date and time first.
  if (fields.order.value === 'oldest') rows.reverse();
  if (fields.order.value === 'largest') rows.sort((a, b) => b.amount - a.amount);
  if (fields.order.value === 'smallest') rows.sort((a, b) => a.amount - b.amount);
  list.replaceChildren(...rows.map(renderExpense));
  list.closest('.history-scroll').hidden = !rows.length;
  empty.hidden = rows.length > 0;
  empty.textContent = error || (expenseHistory.length ? 'По выбранным фильтрам операций нет.' : 'Здесь появятся записанные операции.');

}

async function showExpenses() {
  if (!accessGranted) return;
  await renderLoans();
  const expenses = await listLocalExpenses();
  if (!accessGranted) return;
  expenseHistory = expenses.filter((expense) => !expense.deleted);
  expenseHistory.sort((a, b) => b.date.localeCompare(a.date)
    || (b.time ?? '').localeCompare(a.time ?? '') || b.addedAt - a.addedAt);
  const historyView = JSON.stringify(expenseHistory);
  if (historyView !== renderedHistory) {
    renderHistory();
    for (const draw of charts) draw();
    renderedHistory = historyView;
    if (transactionCard.open) {
      const current = expenseHistory.find(row => row.id === transactionCard.dataset.id);
      if (current) renderTransactionCard(current);
      else transactionCard.close();
    }
  }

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
  if (registration?.active && registration.sync && ((await listPendingExpenses()).length || (await listLoanEntries()).some(row => row.status === 'pending'))) {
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
  if (transactionCard.open) transactionCard.close();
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
  if (editor.contains(form)) {
    editorHome.prepend(form, feedback);
    editor.hidden = true;
    transactionFields.hidden = false;
    cardActions.hidden = false;
    backForm.hidden = false;
    document.querySelector('#transaction-title').textContent = 'Карточка операции';
    if (transactionCard.open) actionToggle.focus();
  }
  editingExpense = undefined;
  form.reset();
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

transactionCard.addEventListener('click', event => {
  if (!cardActions.contains(event.target)) cardActions.open = false;
});

transactionCard.addEventListener('cancel', event => {
  if (cardActions.open) {
    event.preventDefault();
    cardActions.open = false;
    actionToggle.focus();
  }
});

editButton.addEventListener('click', () => {
  const expense = expenseHistory.find(record => record.id === transactionCard.dataset.id);
  if (!expense || !accessGranted || save.disabled) return;
  editor.append(form, feedback);
  editor.hidden = false;
  transactionFields.hidden = true;
  cardActions.open = false;
  cardActions.hidden = true;
  backForm.hidden = true;
  editingExpense = expense;
  formKind = expense.kind ?? 'expense';
  configureKind();
  formTitle.textContent = formKind === 'income' ? 'Редактировать доход' : 'Редактировать расход';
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
  document.querySelector('#transaction-title').textContent = formTitle.textContent;
  amount.focus();
});

transactionCard.addEventListener('close', () => {
  if (editor.contains(form)) resetForm();
});

function scheduleSync() {
  void registerBackgroundSync().catch(() => {});
  void requestSync();
}

cancelEdit.addEventListener('click', () => {
  resetForm();
  setFeedback(feedback, '');
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (save.disabled) return;
  autofillMoment();
  const editing = editingExpense;
  const expense = {
    kind: formKind,
    id: editing?.id ?? crypto.randomUUID(),
    amount: parseRubles(amount.value),
    category: category.value,
    subcategory: formKind === 'expense' ? subcategory.value || null : null,
    date: date.value,
    time: time.value || null,
    comment: comment.value.trim() || null,
  };
  if (editing?.kind === 'income' && editing.category === expense.category) {
    expense.subcategory = editing.subcategory ?? null;
  }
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

list.addEventListener('click', event => {
  const row = event.target.closest('tr');
  const expense = expenseHistory.find(record => record.id === row?.dataset.id);
  if (!accessGranted || !expense) return;
  renderTransactionCard(expense);
  transactionCard.dataset.id = expense.id;
  cardActions.open = false;
  transactionCard.showModal();
});

document.querySelector('#delete-transaction').addEventListener('click', async event => {
  const button = event.currentTarget;
  const expense = expenseHistory.find(record => record.id === transactionCard.dataset.id);
  if (!accessGranted || !expense || button.disabled) return;
  cardActions.open = false;
  actionToggle.focus();
  if (!window.confirm(expense.kind === 'income' ? 'Удалить этот доход?' : 'Удалить этот расход?')) return;

  button.disabled = true;
  try {
    if (!(await deleteLocalExpense(expense.id, expense.revision))) {
      await showExpenses().catch(reportReadError);
      transactionCard.close();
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
    transactionCard.close();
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
