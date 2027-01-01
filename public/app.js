import { setupLogin } from './login.js';
import { setupPhoneLock } from './phone-lock.js';
import { setupPlanning, drawTrend, exportHistory, options } from './planning.js';
import { setupLoans } from './loans.js';
import { categories, entryAmount, incomeCategories, maxCommentLength, parseRubles, searchTransactions, splitAmount, subcategories, suggestCategory, suggestSubcategory, validExpense } from './expense.js';
import { listPlanning, listLoanEntries, deleteLocalExpense, listLocalExpenses, listPendingExpenses, saveLocalExpense, updateLocalExpense } from './storage.js';
import { SessionRequiredError, syncExpenses, syncTag } from './sync.js';

const content = document.querySelector('#app-content');
const nav = document.querySelector('.app-nav');
const loginScreen = document.querySelector('#login-screen');
const storageError = document.getElementById('storage-error');
document.getElementById('retry-storage').onclick = () => location.reload();
const login = setupLogin(completeLogin, restoreAccess);
let loginProvider;
const signOut = document.querySelector('#sign-out');
const sessionsPanel = document.getElementById('sessions-panel');
const sessionList = document.getElementById('session-list');
const sessionFeedback = document.getElementById('session-feedback');
let sessionRequest;
const form = document.querySelector('#expense-form');
const { amount, category, subcategory, date, time, comment } = form.elements;
const formTitle = document.querySelector('#new-expense');
const chartsScreen = document.querySelector('#charts-screen');
const screens = {
  expenses: document.querySelector('#expenses-screen'),
  history: document.querySelector('#history-screen'),
};
const navLinks = document.querySelectorAll('.app-nav a, .kinds a');
const entry = document.getElementById('entry-layout');
const symbols = {
  search:'M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0M16 16l6 6',
  repeat:'M17 2l4 4-4 4M21 6H8a5 5 0 0 0-5 5M7 22l-4-4 4-4M3 18h13a5 5 0 0 0 5-5',
  note:'M4 20l5-1 12-12-4-4L5 15zM14 6l4 4',
  tag:'M3 3h8l10 10-8 8L3 11ZM8 7v1',
  cart:'M2 4h3l3 12h11l3-9H6M10 20a1 1 0 1 1-2 0 1 1 0 1 1 2 0m10 0a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  cup:'M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5ZM17 9h2a3 3 0 0 1 0 6h-2M8 3v2m5-2v2M3 22h16',
  home:'M3 10l9-8 9 8v10H3zM10 20v-7h4v7',
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  bag:'M4 8h16l1 13H3ZM8 10V7a4 4 0 0 1 8 0v3',
  gift:'M4 11v10h16V11M2 7h20v4H2ZM12 7v14M12 7Q5 7 6 4t6 3q7 0 6-3t-6 3',
  car:'M3 16v-4l3-7h12l3 7v6H3v-2m0-5h18M6 15h1m10 0h1M5 18v2m14-2v2',
  health:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z',
  play:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M10 8l6 4-6 4Z',
  work:'M3 7h18v13H3ZM8 7V4h8v3M3 12q9 4 18 0M12 13v3',
  dots:'M5 12h1m5 0h2m5 0h1',
  new:'M12 7v10M7 12h10M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
  history:'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2',
  plan:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2M7 3v4m10-4v4M3 10h18M8 15h3',
  chart:'M10 3a9 9 0 1 0 11 11H10ZM14 2v8h8a9 9 0 0 0-8-8',
  out:'M6 18 18 6M7 6h11v11',in:'M18 6 6 18m0-11v11h11',
  loan:'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2M2 10h20M6 15h4',
  invest:'M3 18l7-8 4 4 7-9m-7 0h7v7',
  person:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
};
function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  svg.classList.add('glyph');
  const path = document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d', symbols[name]);
  svg.append(path);
  return svg;
}
for (const el of document.querySelectorAll('[data-icon]')) el.prepend(icon(el.dataset.icon));

const contour = document.querySelector('#contour');
for (let i = 0; i < 32; i++) {
  const curve = document.createElementNS(contour.namespaceURI, 'path');
  curve.setAttribute('d', `M${115+4*i} 0 Q${315+6*i} 30 ${270+5*i} 113 T${420+3*i} 270`);
  contour.append(curve);
}
const save = document.querySelector('#save');
const cancelEdit = document.querySelector('#cancel-edit');
const feedback = document.querySelector('#feedback');
const historyFeedback = document.querySelector('#history-feedback');
const list = document.querySelector('#expenses');
const transactionCard = document.querySelector('#transaction-card');
const editor = document.querySelector('#transaction-editor');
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
const offlineProviderKey = 'finance-offline-login-provider';
const offlineMethodKey = 'finance-offline-login-method';
const offlineLocalKey = 'finance-offline-local';
const offlineDemoKey = 'finance-offline-demo';
const localDevelopment = location.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(location.hostname);
const dismissals = new WeakMap();
let accessGranted = false;
const phoneLock=setupPhoneLock({
  restore:restoreAccess,
  signOut:()=>signOut.click(),
  hideJournal() {
    accessGranted=false;
    pauseSync();
    if (transactionCard.open) transactionCard.close();
    storageError.hidden=true;
    sessionRequest?.abort();
    sessionsPanel.open=false;
    sessionList.replaceChildren();
    loginScreen.hidden=content.hidden=nav.hidden=true;
    document.getElementById('profile-link').hidden=true;
    document.getElementById('credentials-form').reset();
    save.disabled=true;
  },
});
let expiresOnDevice = 0;
let syncing;
let retryRequested = false;
let syncFailed = false;
let reconnectTimer;
let retryDelay = 1500;
let manualCategory = false;
let manualSubcategory = false;
let expenseHistory = [];
let limits = new Map();
let renderedHistory;
let editingExpense;
// Favorites reference live local rows. Never duplicate transaction data in preferences.
const favoriteKey = 'finance.favorites';
const favoriteIds = new Set((localStorage.getItem(favoriteKey) || '').split(',').filter(Boolean));
const favorites = document.getElementById('favorites');
const pinEntry = document.getElementById('pin-entry');
pinEntry.onclick = () => {
  const id = transactionCard.dataset.id;
  if (favoriteIds.has(id)) favoriteIds.delete(id);
  else favoriteIds.add(id);
  localStorage.setItem(favoriteKey,[...favoriteIds].join(','));
  cardActions.open = false;
  renderFavorites();
  transactionCard.close();
  setFeedback(historyFeedback, favoriteIds.has(id) ?
    'Операция закреплена в форме быстрой записи на этом устройстве.' : 'Операция откреплена.');
};

function renderFavorites() {
  favorites.replaceChildren();
  if (favoriteIds.size) for (const row of expenseHistory) {
    if (!favoriteIds.has(row.id) || (row.kind || 'expense') !== formKind || row.status === 'rejected') continue;
    const view = formatTransaction(row);
    const title = row.comment || view.subcategoryLabel || view.categoryLabel;
    const button = textElement('button','favorite','');
    button.type = 'button';
    button.title = 'Повторить · ' + title + ' · ' + view.amountLabel;
    button.append(icon('repeat'), textElement('span','',title), textElement('b','', (row.amount/100).toLocaleString('ru-RU') + ' ₽'));
    button.onclick = () => repeatTransaction(row);
    favorites.append(button);
  }
  favorites.hidden = !favorites.childElementCount;
}

const drafts = new Map();
function rememberEntry() {
  if (editingExpense) return;
  if (!amount.value && !comment.value && !manualCategory && !manualSubcategory && !editedMoment.time && !editedMoment.date) { drafts.delete(formKind); return; }
  drafts.set(formKind,{amount:amount.value,comment:comment.value,category:category.value,subcategory:subcategory.value,
    date:editedMoment.date ? date.value : '',time:editedMoment.time ? time.value : ''});
}
function resumeEntry() {
  const draft = drafts.get(formKind);
  if (!draft) return;
  amount.value = draft.amount;
  amount.dispatchEvent(new Event('input',{bubbles:true}));
  comment.value = draft.comment;
  if ([...category.options].some(o=>o.value===draft.category)) {
    category.value = draft.category;
    manualCategory = true;
    showSubcategories();
    subcategory.value = draft.subcategory;
    manualSubcategory = true;
  }
  if (draft.date) {date.value=draft.date;editedMoment.date=true}
  if (draft.time) {time.value=draft.time;editedMoment.time=true}
  resizeAmount();
  updateMomentLabel();
  commentSize();
}
const renderLoans = setupLoans(() => {
  void showExpenses().catch(reportReadError);
  scheduleSync();
});
function useNewCategory(id) {
  const back = document.getElementById('catalog-back');
  if (currentScreen !== 'categories' || back.hash === '#settings') return;
  const [type, group, key] = id.split(':');
  if ((type === 'category' && group !== formKind) || (type === 'sub' && formKind !== 'expense')) return;
  navigateTo(back.hash.slice(1));
  category.value = type === 'sub' ? group : key;
  category.dispatchEvent(new Event('change'));
  if (type === 'sub') {
    subcategory.value = key;
    manualSubcategory = true;
  }
  setFeedback(feedback,'Категория выбрана. Можно записать операцию.');
  (amount.value ? save : amount).focus();
}
const renderPlanning = setupPlanning(showExpenses, scheduleSync, useNewCategory);
const extraScreens = ['plan','categories','investments','settings'];
let currentScreen;
let formKind = 'expense';
const editedMoment = { date: false, time: false };

function showScreen(moveFocus = false) {
  const route = location.hash.slice(1);
  const screen = ['history', 'incomes', 'loans', 'charts', ...extraScreens].includes(route) ? route : 'expenses';
  if (screen === currentScreen) return;
  currentScreen = screen;
  document.getElementById('back-chart').hidden = true;
  const titles = {expenses:'Расход',incomes:'Доход',loans:'Кредиты',investments:'Инвестиции',history:'История',plan:'План',charts:'Аналитика',settings:'Профиль',categories:'Категории'};
  document.title = titles[screen] + ' · Мои финансы';
  entry.hidden = !['expenses','incomes','loans','investments'].includes(screen);
  if (transactionCard.open && screen !== 'history') transactionCard.close();
  screens.history.hidden = screen !== 'history';
  document.querySelector('#loans-screen').hidden = screen !== 'loans';
  for (const id of extraScreens) document.getElementById(id + '-screen').hidden = id !== screen;
  chartsScreen.hidden = screen !== 'charts';
  screens.expenses.hidden = screen !== 'expenses' && screen !== 'incomes';
  const nextKind = screen === 'incomes' ? 'income' : 'expense';
  if (!screens.expenses.hidden && nextKind !== formKind) {
    rememberEntry();
    formKind = nextKind;
    resetForm();
    resumeEntry();
    setFeedback(feedback, '');
  }
  for (const link of navLinks) {
    const target = !entry.hidden && link.closest('.app-nav') ? 'expenses' : screen;
    if (link.hash === `#${target}`) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (screen === 'investments' || screen === 'loans') {
    const now = new Date();
    const today = new Date(now.getTime() - now.getTimezoneOffset()*60000).toISOString().slice(0,10);
    for (const field of entry.querySelectorAll('#' + screen + '-screen input[type=date]')) {
      if (!field.form.elements.amount.value && !field.matches(':focus')) field.value = today;
    }
  }
  if (moveFocus) {
    window.scrollTo(0, 0);
    const heading = entry.hidden ? content.querySelector('.app-screen:not([hidden]) h1') : entry.querySelector('h1');
    heading.focus({ preventScroll: true });
  }
}

function navigateTo(screen) {
  location.hash = screen;
  showScreen(true);
}

function focusEntry(screen) {
  navigateTo(screen);
  let target = amount;
  if (screen === 'investments') target = document.querySelector('#investment [name=amount]');
  if (screen === 'loans') {
    target = document.getElementById(document.getElementById('payment-card').hidden ? 'loan-amount' : 'payment-amount');
  }
  if (target.closest('details')) target.closest('details').open = true;
  target.focus({preventScroll:true});
  if (target.value) target.select();
}

function updateKeyboardSpace() {
  const view = window.visualViewport;
  const space = Math.max(0, window.innerHeight - view.height - view.offsetTop);
  document.body.classList.toggle('keyboard-visible', view.scale === 1 && space > 110);
  document.body.style.setProperty('--keyboard-space', (space + 6) + 'px');
}
window.visualViewport?.addEventListener('resize', updateKeyboardSpace);
window.visualViewport?.addEventListener('scroll', updateKeyboardSpace);
const kindLinks = [...document.querySelectorAll('.kinds a')];
kindLinks.forEach((link,index) => {
  link.title = link.textContent + ' · Alt+' + (index + 1);
  link.setAttribute('aria-keyshortcuts','Alt+' + (index + 1));
  link.onclick = event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    focusEntry(link.hash.slice(1));
  };
});
document.addEventListener('keydown', event => {
  if (!accessGranted || transactionCard.open || !event.altKey || event.ctrlKey || event.metaKey ||
      event.shiftKey || !/^Digit[1-4]$/.test(event.code)) return;
  event.preventDefault();
  focusEntry(kindLinks[Number(event.code.at(-1))-1].hash.slice(1));
});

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
  const drillBack = textElement('button','drill-back cancel-edit','‹ Все категории');
  drillBack.onclick = () => {
    choice.value = '';
    split.checked = false;
    draw();
  };
  ring.before(drillBack);
  const inspect = textElement('button','cancel-edit chart-inspect','');
  legend.after(inspect);
  inspect.onclick = () => {
    filters.reset();
    fields.kind.value = kind;
    refreshCategoryFilter();
    fields.category.value = choice.value;
    fields.from.value = from.value;
    fields.to.value = to.value;
    renderHistory();
    navigateTo('history');
    document.getElementById('back-chart').hidden = false;
  };
  const trend = document.createElement('div');
  trend.className = 'trend';
  if (kind === 'expense') chart.append(trend);

  const custom = chart.querySelector('.period-custom');
  const presets = chart.querySelectorAll('[data-months]');
  const navigation = chart.querySelector('.period-nav');
  const [previous, next] = navigation.querySelectorAll('button');
  let months = 0;

  function selectPeriod(size) {
    months = size;
    navigation.hidden = !size;
    const label = custom.querySelector('summary');
    if (size === null) {
      const dateLabel = value => value.split('-').reverse().join('.');
      label.textContent = [(from.value ? 'С ' + dateLabel(from.value) : ''), (to.value ? 'По ' + dateLabel(to.value) : '')].filter(Boolean).join(' · ');
    } else {
      label.textContent = 'Свой период';
      if (size || document.activeElement?.type !== 'date') custom.open = false;
    }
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
    options(choice, choices, 'Все категории');
    drillBack.hidden = !choice.value;
    const included = [];
    const totals = new Map();
    let total = 0;
    for (const row of expenseHistory) {
      if (row.status === 'rejected' || (row.kind ?? 'expense') !== kind || (from.value && row.date < from.value)
          || (to.value && row.date > to.value) || (choice.value && row.category !== choice.value)) continue;
      included.push(row);
      let label = choices[row.category];
      if (split.checked) {
        const detail = subcategories[row.category]?.[row.subcategory] ?? 'Без подкатегории';
        label = choice.value ? detail : `${label} · ${detail}`;
      }
      totals.set(label, (totals.get(label) ?? 0) + row.amount);
      total += row.amount;
    }
    split.closest('label').hidden = kind === 'income' && !included.some(row=>row.subcategory);
    if (kind === 'expense') drawTrend(trend, included, from.value, to.value, key=>{
      const days = included.filter(row=>row.date.startsWith(key)).map(row=>row.date).sort();
      inspect.click();
      fields.from.value = days[0];
      fields.to.value = days.at(-1);
      renderHistory();
    });
    inspect.hidden = !total;
    inspect.textContent = 'К операциям · ' + included.length;
    ring.hidden = !total;
    message.hidden = total > 0;
    legend.replaceChildren();
    if (!total) {
      message.textContent = from.value && to.value && from.value > to.value
        ? 'Дата начала позже даты окончания.' : 'За выбранный период нет операций.';
      return;
    }
    ring.querySelector('strong').textContent = rubles.format(total / 100);
    ring.setAttribute('aria-label',title + ' · ' + rubles.format(total / 100));
    const stops = [];
    let accumulated = 0;
    const groups = [...totals].sort((a, b) => b[1] - a[1]);
    for (const [label, sum] of groups) {
      const palette = kind === 'income' ? ['#069574','#66ceb0','#4068df','#afb7ff'] :
        ['#3958ea','#9562d2','#fa9d50','#2ab598','#ec6689','#56abdf'];
      const color = palette[stops.length] ?? `hsl(${stops.length * 137.5}, 52%, 43%)`;
      const start = accumulated / total * 100;
      accumulated += sum;
      stops.push(`${color} ${start}% ${accumulated / total * 100}%`);
      const item = document.createElement('li');
      item.style.setProperty('--slice', color);
      const share = (sum / total).toLocaleString('ru-RU', { style: 'percent', maximumFractionDigits: 1 });
      const drill = !choice.value && !split.checked;
      const name = textElement(drill ? 'button' : 'span', 'slice-label', label);
      if (drill) name.onclick = () => {
        choice.value = included.find(row => choices[row.category] === label).category;
        split.checked = kind === 'expense' || included.some(row=>row.category===choice.value && row.subcategory);
        draw();
        drillBack.focus({preventScroll:true});
        drillBack.scrollIntoView({block:'nearest'});
      };
      item.append(name, textElement('span', 'muted', share),
        textElement('strong', '', rubles.format(sum / 100)));
      legend.append(item);
    }
    ring.style.background = `conic-gradient(${stops.join(', ')})`;
  }

  chart.addEventListener('input', event => {
    if (event.target === from || event.target === to) selectPeriod(from.value || to.value ? null : 0);
    if (event.target === choice) split.checked = Boolean(choice.value) && (kind === 'expense' || expenseHistory.some(row=>row.category===choice.value && row.subcategory));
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

function previewLimit() {
  const hint = document.getElementById('limit-preview');
  const month = date.value.slice(0,7);
  const limit = limits.get('plan:' + month + ':' + category.value);
  hint.hidden = formKind !== 'expense' || !limit;
  if (hint.hidden) return;
  const spent = expenseHistory.reduce((total,row) => {
    if (row.id === editingExpense?.id || row.status === 'rejected' || row.kind === 'income' ||
      row.category !== category.value || !row.date.startsWith(month + '-')) return total;
    return total + row.amount;
  },0);
  const entered = entryAmount(amount.value);
  const remaining = limit - spent - (entered ?? 0);
  hint.dataset.over = String(remaining < 0);
  const prefix = remaining < 0 ? 'Сверх лимита ' : entered ? 'После записи останется ' : 'Остаток лимита ';
  hint.textContent = prefix + rubles.format(Math.abs(remaining)/100);
  if (entered) hint.textContent += ' · ' + Math.round((spent+entered)*100/limit) + '% лимита';
}
amount.addEventListener('input',previewLimit);
function updateMomentLabel() {
  previewLimit();
  const local = new Date();
  const today = new Date(local.getTime()-local.getTimezoneOffset()*60000).toISOString().slice(0,10);
  const day = date.value === today ? 'Сегодня' : date.value.split('-').reverse().join('.');
  document.getElementById('when').textContent = [day,time.value].filter(Boolean).join(', ');
}
function resizeAmount() {
  amount.style.width = Math.max(1.05, amount.value.length + .16) + 'ch';
  amount.classList.toggle('long', amount.value.length > 8);
}
amount.addEventListener('input',resizeAmount);
function autofillMoment(keepFocused = false) {
  const now = new Date();
  const twoDigits = (number) => String(number).padStart(2, '0');
  if (!editedMoment.date && (!keepFocused || document.activeElement !== date)) {
    date.value = `${now.getFullYear()}-${twoDigits(now.getMonth() + 1)}-${twoDigits(now.getDate())}`;
  }
  if (!editedMoment.time && (!keepFocused || document.activeElement !== time)) {
    time.value = `${twoDigits(now.getHours())}:${twoDigits(now.getMinutes())}`;
  }
  updateMomentLabel();
}

function categoryBadge(key) {
  const name = (categories[key] || incomeCategories[key] || '').toLowerCase();
  const symbol = {groceries:'cart',dining:'cup',home:'home',health:'health',transport:'car',
    leisure:'play',salary:'work',investments:'invest',freelance:'work',other:'dots'}[key]
    ?? (/подар/.test(name) ? 'gift' : /развит|учеб/.test(name) ? 'book' :
      /постоян/.test(name) ? 'home' : /быт/.test(name) ? 'bag' : incomeCategories[key] ? 'in' : 'loan');
  const badge = textElement('span','badge badge-' + symbol,'');
  badge.append(icon(symbol));
  return badge;
}

function renderShortcuts() {
  document.getElementById('auto-pick').hidden = Boolean(manualCategory || editingExpense ||
    !expenseHistory.some(row=>row.category===category.value));
  const choices = formKind === 'expense' ? categories : incomeCategories;
  const counts = new Map();
  for (const row of expenseHistory) counts.set(row.category,(counts.get(row.category) || 0)+1);
  const badge = document.getElementById('auto-pick');
  badge.textContent = '· часто (' + (counts.get(category.value) || 0) + ')';
  badge.title = 'Количество записей в предложенной категории';
  const keys = Object.keys(choices).sort((a,b)=>(counts.get(b)||0)-(counts.get(a)||0)).slice(0,4);
  if (category.value && !keys.includes(category.value)) keys[keys.length-1] = category.value;
  const shortcuts = document.getElementById('shortcuts');
  shortcuts.replaceChildren(...keys.map(key => {
    const title = choices[key];
    const button = textElement('button','shortcut','');
    button.type = 'button';
    button.title = title;
    button.setAttribute('aria-label', title);
    button.setAttribute('aria-pressed',String(key===category.value));
    const label = { 'Кафе и рестораны':'Кафе', 'Постоянные траты':'Платежи', 'Другой доход':'Другое' }[title] ?? title;
    button.append(categoryBadge(key), textElement('span','shortcut-name',label));
    button.onclick = () => {
      if (category.value === key) { amount.focus(); return; }
      category.value = key;
      category.dispatchEvent(new Event('change'));
      amount.focus({preventScroll:true});
    };
    return button;
  }));
}

function appendCreateOption() {
  if (!editingExpense && !category.querySelector('option[value="new"]')) category.add(new Option('＋ Настроить категории','new'));
}
function showSubcategories() {
  appendCreateOption();
  previewLimit();
  renderShortcuts();
  if (subcategory.disabled) return;
  const options = Object.entries(subcategories[category.value] ?? {});
  subcategory.labels[0].hidden = !options.length;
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
  if (!editingExpense) renderFavorites();
  subcategory.disabled = income;
  subcategory.hidden = income;
  subcategory.labels[0].hidden = income;
  const choices = income ? incomeCategories : categories;
  category.replaceChildren(...Object.entries(choices).map(([value, label]) => new Option(label, value)));
  formTitle.textContent = income ? 'Новый доход' : 'Новый расход';
  save.textContent = income ? 'Записать доход' : 'Записать расход';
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
  field.addEventListener('input', () => { editedMoment[field.name] = true; updateMomentLabel(); });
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

function renderRecent() {
  const recent = document.getElementById('recent');
  recent.replaceChildren();
  if (!expenseHistory.length) {
    recent.append(textElement('p','muted','Здесь появятся ваши доходы и расходы.'));
    return;
  }
  for (const row of expenseHistory.slice(0,4)) {
    const view = formatTransaction(row);
    const line = textElement('div','recent-line','');
    line.setAttribute('role','listitem');
    const open = textElement('button','recent-open','');
    const description = textElement('span','recent-info','');
    const title = view.subcategoryLabel || view.categoryLabel;
    const day = new Date(row.date).toLocaleDateString('ru-RU',{day:'numeric', month:'short',timeZone:'UTC'});
    description.append(textElement('b','',title), textElement('small','',day + (row.time ? ' · ' + row.time : '')));
    const value = (row.kind === 'income' ? '+' : '−') + (row.amount/100).toLocaleString('ru-RU') + ' ₽';
    open.append(categoryBadge(row.category),description,textElement('b',view.amountClass,value));
    open.onclick = () => {
      navigateTo('history');
      document.querySelector('#expenses [data-id="' + row.id + '"] button')?.focus({preventScroll:true});
      openCard(row);
    };
    const again = textElement('button','again','');
    again.append(icon('repeat'));
    again.title = 'Повторить ' + title + ' ' + value;
    again.setAttribute('aria-label',again.title);
    again.onclick = () => repeatTransaction(row);
    line.append(open,again);
    recent.append(line);
  }
}

function renderExpense(expense) {
  const item = document.createElement('tr');
  const description = document.createElement('td');
  description.className = 'expense-description';
  const { type, categoryLabel, subcategoryLabel, dayLabel, amountLabel, amountClass } = formatTransaction(expense);
  item.dataset.id = expense.id;
  if (amountLabel.length>13) item.classList.add('wide-amount');
  const open = textElement('button', 'transaction-link', subcategoryLabel ? `${categoryLabel} · ${subcategoryLabel}` : categoryLabel);
  open.type = 'button';
  open.setAttribute('aria-haspopup', 'dialog');
  open.setAttribute('aria-label', `Открыть операцию «${categoryLabel}» на ${amountLabel}`);
  description.append(categoryBadge(expense.category),open);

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
const search = document.getElementById('search');
let pinnedQuery = '';
search.addEventListener('input',renderHistory);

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
  if (event.target === fields.wholeMonth && !fields.wholeMonth.value) fields.from.value = fields.to.value = '';
  if (event.target === fields.wholeMonth && /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(fields.wholeMonth.value)) {
    const [y,m] = fields.wholeMonth.value.split('-').map(Number);
    fields.from.value = fields.wholeMonth.value + '-01';
    fields.to.value = new Date(Date.UTC(y,m,0)).toISOString().slice(0,10);
  }
  if ([fields.from,fields.to].includes(event.target)) fields.wholeMonth.value = '';
  if (event.target === fields.kind) refreshCategoryFilter();
  renderHistory();
});
filters.addEventListener('submit', event => {
  event.preventDefault();
  filters.parentElement.open = false;
  (list.querySelector('.transaction-link') || document.getElementById('unfilter')).focus();
});
filters.addEventListener('reset', event => {
  event.preventDefault();
  search.value = '';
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
  fields.to.min = from;
  fields.from.max = to;
  const min = amountBound(fields.minAmount.value, 0);
  const max = amountBound(fields.maxAmount.value, Infinity);
  let error = '';
  if (from && to && from > to) error = 'Начало периода должно быть раньше окончания или совпадать с ним.';
  else if (min === null || max === null) error = 'Введите сумму в рублях с точностью до копеек.';
  else if (min > max) error = 'Минимальная сумма превышает максимальную.';
  for (const [field,invalid] of [[fields.to,from && to && from > to],[fields.minAmount,min === null],
    [fields.maxAmount,max === null || (min !== null && min > max)]]) {
    field.setAttribute('aria-invalid',String(Boolean(invalid)));
    if (invalid) field.setAttribute('aria-describedby','empty');
    else field.removeAttribute('aria-describedby');
  }
  const swap = document.getElementById('swap-bounds');
  const reversedDates = from && to && from > to;
  const reversedAmounts = min !== null && max !== null && min > max;
  swap.hidden = !reversedDates && !reversedAmounts;
  swap.onclick = () => {
    if (reversedDates) [fields.from.value,fields.to.value] = [to,from];
    if (reversedAmounts) [fields.minAmount.value,fields.maxAmount.value] = [fields.maxAmount.value,fields.minAmount.value];
    renderHistory();
  };
  const clear = document.getElementById('clear-query');
  clear.hidden = !search.value;
  clear.onclick = () => {search.value = '';renderHistory();search.focus()};
  const query = search.value.trim().toLowerCase();
  const pin = document.getElementById('pin-query');
  pin.parentElement.hidden = !query && !pinnedQuery;
  pin.textContent = query ? (query === pinnedQuery ? 'Открепить запрос' : 'Закрепить запрос') : 'Искать «' + pinnedQuery + '»';
  pin.onclick = () => {
    if (!query) search.value = pinnedQuery;
    else pinnedQuery = query === pinnedQuery ? '' : query;
    renderHistory();
  };
  const matches = searchTransactions(query);
  for (const button of document.querySelectorAll('.kind-filter button')) {
    button.setAttribute('aria-pressed',String(fields.kind.value===button.dataset.kind));
    button.onclick = () => { fields.kind.value = button.dataset.kind; refreshCategoryFilter(); renderHistory(); };
  }
  const activeFilters = [from,to,fields.frequency.value,fields.minAmount.value,fields.maxAmount.value,fields.kind.value,fields.category.value].filter(Boolean).length;
  filters.parentElement.querySelector('summary').textContent = 'Фильтры и сортировка' + (activeFilters ? ' · ' + activeFilters : '');
  const conditions = document.getElementById('active-conditions');
  conditions.replaceChildren();
  for (const [field,title] of [[fields.from,'С'],[fields.to,'По'],[fields.minAmount,'От ₽'],[fields.maxAmount,'До ₽'],[fields.kind,''],[fields.category,''],[fields.frequency,'']]) {
    if (!field.value) continue;
    const value = field.selectedOptions ? field.selectedOptions[0].textContent :
      field.type === 'date' ? field.value.split('-').reverse().join('.') : field.value;
    const label = (title + ' ' + value).trim();
    const chip = textElement('button','cancel-edit',label + ' ×');
    chip.setAttribute('aria-label','Снять фильтр ' + label);
    chip.onclick = () => {field.value = '';field.dispatchEvent(new Event('input',{bubbles:true}))};
    conditions.append(chip);
  }
  document.getElementById('frequency-help').hidden = !fields.frequency.value;
  const repeats = new Map();
  const keyOf = row => JSON.stringify([row.kind || 'expense',row.category,row.amount,row.comment?.trim().toLowerCase()]);
  if (fields.frequency.value) for (const row of expenseHistory) {
    const key = keyOf(row);
    repeats.set(key,(repeats.get(key)||0)+1);
  }
  const rows = error ? [] : expenseHistory.filter(row => (!fields.frequency.value || repeats.get(keyOf(row)) > 1) && (!query || matches(row)) &&
    (!from || row.date >= from) && (!to || row.date <= to) && row.amount >= min && row.amount <= max
    && (!fields.kind.value || (row.kind ?? 'expense') === fields.kind.value)
    && (!fields.category.value || row.category === fields.category.value));
  // expenseHistory already uses newest date and time first.
  if (fields.order.value === 'oldest') rows.reverse();
  if (fields.order.value === 'largest') rows.sort((a, b) => b.amount - a.amount);
  if (fields.order.value === 'smallest') rows.sort((a, b) => a.amount - b.amount);
  for (const header of document.querySelectorAll('[data-sort]')) {
    const [desc,asc] = header.dataset.sort.split(' ');
    header.parentElement.setAttribute('aria-sort',fields.order.value===desc?'descending':fields.order.value===asc?'ascending':'none');
    header.onclick = () => {fields.order.value=fields.order.value===desc?asc:desc;renderHistory()};
  }
  document.getElementById('history-count').textContent = (rows.length > 60 ? 'Найдено ' : 'Показано ') + rows.length + ' из ' + expenseHistory.length;
  const flow = document.getElementById('flow');
  flow.hidden = !rows.length;
  const accepted = rows.filter(r=>r.status !== 'rejected');
  const incoming = accepted.reduce((n,r)=>n+(r.kind==='income' ? r.amount : 0),0);
  const outgoing = accepted.reduce((n,r)=>n+(r.kind==='income' ? 0 : r.amount),0);
  const checks = document.getElementById('checks');
  const spent = accepted.filter(r=>r.kind !== 'income');
  checks.hidden = !spent.length;
  if (spent.length) checks.textContent = 'Средний чек ' + rubles.format(outgoing/spent.length/100)
    + ' · Максимум ' + rubles.format(spent.reduce((n,r)=>Math.max(n,r.amount),0)/100);
  flow.replaceChildren();
  for (const [title,n] of [['Доходы',incoming],['Расходы',outgoing],['Разница',incoming-outgoing]]) {
    const cell = textElement('div','',title);
    cell.append(textElement('b','',(n/100).toLocaleString('ru-RU') + ' ₽'));
    flow.append(cell);
  }
  const download = document.getElementById('export-history');
  document.getElementById('csv-info').hidden = download.hidden = !rows.length;
  download.textContent = 'Скачать CSV · ' + rows.length;
  download.onclick = () => exportHistory(rows,from,to);
  // Render only one page up front. Totals and export always use the full result.
  const more = document.getElementById('more-results');
  let shown = 0;
  function showNextPage() {
    const start = shown;
    const batch = document.createDocumentFragment();
    for (const row of rows.slice(start,start+60)) {
      const el = renderExpense(row);
      if (shown && ['newest','oldest'].includes(fields.order.value) && row.date !== rows[shown-1].date) el.classList.add('new-day');
      batch.append(el);
      shown++;
    }
    list.append(batch);
    more.hidden = shown === rows.length;
    more.textContent = 'Показать ещё · ' + (rows.length-shown);
    if (start) list.children[start]?.querySelector('button').focus({preventScroll:true});
  }
  list.replaceChildren();
  showNextPage();
  more.onclick = showNextPage;
  list.closest('.history-scroll').hidden = !rows.length;
  empty.hidden = rows.length > 0;
  const addRelated = document.getElementById('add-related');
  addRelated.hidden = !fields.category.value;
  addRelated.onclick = () => {
    const key = fields.category.value;
    focusEntry(Object.hasOwn(incomeCategories,key) ? 'incomes' : 'expenses');
    category.value = key;
    category.dispatchEvent(new Event('change'));
  };
  const unfilter = document.getElementById('unfilter');
  unfilter.hidden = Boolean(rows.length || !expenseHistory.length);
  unfilter.onclick = () => filters.reset();
  empty.textContent = error || (expenseHistory.length ? 'По выбранным фильтрам операций нет.' : 'Здесь появятся записанные операции.');

}

async function showExpenses() {
  if (!accessGranted) return;
  await renderLoans();
  const [expenses, planning, loans] = await Promise.all([listLocalExpenses(), listPlanning(), listLoanEntries()]);
  if (!accessGranted) return;
  expenseHistory = expenses.filter((expense) => !expense.deleted);
  expenseHistory.sort((a, b) => b.date.localeCompare(a.date)
    || (b.time ?? '').localeCompare(a.time ?? '') || b.addedAt - a.addedAt);
  limits = new Map(planning.filter(r => r.id.startsWith('plan:') && !r.isDeleted && r.status !== 'rejected').map(r => [r.id,r.amount]));
  previewLimit();
  if (renderPlanning(planning, expenseHistory, loans)) {
    const previous = subcategory.value;
    options(category, formKind === 'income' ? incomeCategories : categories);
    showSubcategories();
    if (!subcategory.disabled && (manualSubcategory || editingExpense)) subcategory.value = previous;
    refreshCategoryFilter();
    renderedHistory = undefined;
  }
  const historyView = JSON.stringify(expenseHistory);
  if (historyView !== renderedHistory) {
    if (!editingExpense && !manualCategory && !manualSubcategory && !amount.value) autofillCategories();
    else renderShortcuts();
    renderHistory();
    renderRecent();
    renderFavorites();
    for (const draw of charts) draw();
    renderedHistory = historyView;
    if (transactionCard.open) {
      const current = expenseHistory.find(row => row.id === transactionCard.dataset.id);
      if (current) renderTransactionCard(current);
      else transactionCard.close();
    }
  }

  const pending = [...expenses, ...planning, ...loans].filter((expense) => expense.status === 'pending').length;
  const rejected = [...expenses,...planning,...loans].filter(r=>r.status==='rejected').length;
  document.getElementById('queue-info').textContent = 'Ожидают отправки · ' + pending + '  /  Отклонено · ' + rejected;
  const failedDeletion = expenses.some((expense) => expense.deleted && expense.status === 'rejected');
  let nextStatus = '';
  if (planning.some(r => r.status === 'rejected')) nextStatus = 'Не удалось синхронизировать изменения плана или категорий.';
  else if (failedDeletion) nextStatus = 'Не удалось синхронизировать удаление.';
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
  clearTimeout(reconnectTimer);
  const run = new AbortController();
  syncing = run;
  // WebKit can stop accepting new fetches before pagehide during a reload.
  window.addEventListener('beforeunload', pauseSync);

  try {
    do {
      retryRequested = false;
      try {
        await syncExpenses(run.signal);
        if (run.signal.aborted) return;
        document.getElementById('last-sync').textContent = 'Последняя синхронизация · ' + new Date().toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'});
        syncFailed = false;
        retryDelay = 1500;
      } catch (error) {
        if (run.signal.aborted) return;
        if (error instanceof SessionRequiredError) {
          lockAccess('Войдите снова, чтобы продолжить синхронизацию.');
          return;
        }
        syncFailed = true;
      }
      await showExpenses();
    } while (retryRequested && accessGranted && !run.signal.aborted && navigator.onLine);
  } catch {
    reportReadError();
  } finally {
    window.removeEventListener('beforeunload', pauseSync);
    syncing = undefined;
    if (run.signal.aborted && retryRequested && accessGranted && !document.hidden) void requestSync();
    showConnection();
    // Some browsers stay nominally online after an offline restart and emit no online event.
    if (!run.signal.aborted && accessGranted && syncFailed && navigator.onLine && !document.hidden) {
      reconnectTimer = setTimeout(requestSync,retryDelay);
      retryDelay = Math.min(30000,retryDelay*2);
    }
  }
}

async function registerBackgroundSync() {
  const registration = await navigator.serviceWorker?.getRegistration();
  if (registration?.active && registration.sync && ((await listPlanning()).some(row => row.status === 'pending') || (await listPendingExpenses()).length || (await listLoanEntries()).some(row => row.status === 'pending'))) {
    await registration.sync.register(syncTag);
  }
}

function showConnection() {
  connection.dataset.online = String(navigator.onLine && !syncFailed);
  connection.textContent = !navigator.onLine ? 'Без интернета' : syncFailed ? 'Нет связи' : 'В сети';
}

function showOfflineReadiness() {
  if (!navigator.serviceWorker.controller) return;
  offlineStatus.textContent = 'Приложение готово к работе без интернета.';
  if (accessGranted) void registerBackgroundSync().catch(() => {});
}

function setFeedback(element, message, error = false) {
  clearTimeout(dismissals.get(element));
  if (!error && message.startsWith('Записано')) {
    dismissals.set(element,setTimeout(() => { element.textContent = ''; },6000));
  }
  element.dataset.error = String(error);
  element.textContent = message;
}

function lockAccess(message = '') {
  phoneLock.reset();
  storageError.hidden = true;
  if (transactionCard.open) transactionCard.close();
  drafts.clear();
  accessGranted = false;
  syncing?.abort();
  clearTimeout(reconnectTimer);
  expiresOnDevice = 0;
  localStorage.removeItem(offlineLocalKey);
  localStorage.removeItem(offlineAccessKey);
  localStorage.removeItem(offlineProviderKey);
  localStorage.removeItem(offlineMethodKey);
  localStorage.removeItem(offlineDemoKey);
  content.hidden = true;
  nav.hidden = true;
  document.getElementById('profile-link').hidden = true;
  signOut.hidden = true;
  sessionRequest?.abort();
  sessionsPanel.open = false;
  sessionsPanel.hidden = true;
  sessionList.replaceChildren();
  sessionFeedback.textContent = '';
  demoStatus.hidden = true;
  save.disabled = true;
  expenseHistory = [];
  renderedHistory = undefined;
  list.replaceChildren();
  resetForm();
  setFeedback(feedback, '');
  setFeedback(historyFeedback, '');
  login.open(loginProvider, message);
}

async function completeLogin(session) {
  await grantAccess(session.expiresAt, false, session);
  if (!accessGranted || session.method !== 'telegram' || session.username) return;
  const later = document.getElementById('credentials-later');
  later.hash = currentScreen === 'settings' ? 'expenses' : currentScreen;
  later.hidden = false;
  navigateTo('settings');
  const panel = document.getElementById('credentials-panel');
  document.getElementById('profile').before(panel);
  panel.open = true;
  window.scrollTo(0, 0);
  panel.querySelector('summary').focus({preventScroll:true});
}

async function grantAccess(expiresAt, demo = false, session = {}) {
  expiresOnDevice = expiresAt ?? 0;
  const method = session.method || loginProvider;
  if (expiresAt) {
    localStorage.setItem(offlineAccessKey, String(expiresAt));
    localStorage.setItem(offlineProviderKey, loginProvider);
    localStorage.setItem(offlineMethodKey, method);
  } else {
    localStorage.removeItem(offlineAccessKey);
    localStorage.removeItem(offlineProviderKey);
    localStorage.removeItem(offlineMethodKey);
  }
  if (demo) localStorage.setItem(offlineDemoKey, '1');
  else localStorage.removeItem(offlineDemoKey);
  if (localDevelopment && !expiresAt && !demo) localStorage.setItem(offlineLocalKey, '1');
  else localStorage.removeItem(offlineLocalKey);
  // Open the encrypted history before starting a sync or enabling new writes.
  try {
    if (!await phoneLock.prepare(Boolean(expiresAt))) return;
    accessGranted = true;
    await showExpenses();
  }
  catch {
    if (!document.getElementById('unlock-screen').hidden) return;
    accessGranted = false;
    syncing?.abort();
    loginScreen.hidden = content.hidden = true;
    storageError.hidden = false;
    return;
  }
  if (!accessGranted) return;
  storageError.hidden = true;
  scheduleSync();
  autofillCategories();
  save.disabled = false;
  login.close({method, username:session.username, provider:loginProvider});
  content.hidden = false;
  nav.hidden = false;
  document.getElementById('profile-link').hidden = false;
  signOut.hidden = !expiresAt;
  sessionsPanel.hidden = !expiresAt;
  const sessionNote = document.getElementById('session-note');
  sessionNote.hidden = !expiresAt;
  if (expiresAt) {
    const label = method === 'telegram' ? 'Вход через Telegram' : 'Вход по паролю';
    sessionNote.textContent = label + ' · до ' + new Date(expiresAt).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'});
  }
  demoStatus.hidden = !demo;
}

async function restoreAccess() {
  let session;
  try {
    const response = await fetch('/api/session', { signal: AbortSignal.timeout(3500) });
    if (!response.ok) throw new Error('Session status is unavailable');
    session = await response.json();
  } catch {
    if (localDevelopment && localStorage.getItem(offlineLocalKey) === '1') return grantAccess();
    if (localStorage.getItem(offlineDemoKey) === '1') return grantAccess(undefined, true);
    const cachedExpiry = Number(localStorage.getItem(offlineAccessKey));
    if (cachedExpiry > Date.now()) {
      loginProvider = localStorage.getItem(offlineProviderKey) === 'telegram' ? 'telegram' : 'password';
      return grantAccess(cachedExpiry,false,{method:localStorage.getItem(offlineMethodKey)});
    }
    lockAccess('Для первого входа подключитесь к интернету.');
    return;
  }
  loginProvider = session.required ? (session.provider === 'telegram' ? 'telegram' : 'password') : undefined;
  if (localDevelopment && session.authenticated && !session.required && !session.demo) return grantAccess();
  if (session.demo === true && !session.required && session.authenticated) return grantAccess(undefined, true);
  if (session.required && session.authenticated && session.expiresAt > Date.now()) return grantAccess(session.expiresAt,false,session);
  lockAccess();
}

function deviceRow(session) {
  const row = document.createElement('li');
  const description = document.createElement('div');
  const name = document.createElement('strong');
  name.textContent = session.device || 'Устройство';
  const details = document.createElement('span');
  details.className = 'muted';
  const method = session.method === 'telegram' ? 'Telegram' : 'Пароль';
  const date = time => new Date(time).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'});
  details.textContent = method + ' · ' + date(session.startedAt) + ' · до ' + date(session.expiresAt);
  description.append(name,details);
  row.append(description);
  if (session.current) {
    const here = document.createElement('span');
    here.textContent = 'Этот сеанс';
    row.append(here);
  } else {
    const end = document.createElement('button');
    end.type = 'button';
    end.textContent = 'Завершить';
    end.setAttribute('aria-label','Завершить сеанс · ' + name.textContent + ' · ' + date(session.startedAt));
    end.onclick = () => {
      if (confirm('Завершить сеанс на устройстве «' + name.textContent + '»?')) void manageSessions(session.id,row);
    };
    row.append(end);
  }
  return row;
}

async function manageSessions(target,row) {
  if (sessionsPanel.hidden || sessionRequest) return;
  const run = sessionRequest = new AbortController();
  const buttons = sessionsPanel.querySelectorAll('button');
  buttons.forEach(button => button.disabled = true);
  setFeedback(sessionFeedback,target ? 'Завершаем сеансы…' : 'Обновляем список…');
  try {
    const url = '/api/sessions' + (target && target !== 'all' ? '/' + target : '');
    const response = await fetch(url,{method:target ? 'DELETE' : 'GET',
      signal:AbortSignal.any ? AbortSignal.any([run.signal,AbortSignal.timeout(10000)]) : AbortSignal.timeout(10000)});
    if (run.signal.aborted) return;
    if (response.status === 401) return lockAccess('Войдите снова, чтобы продолжить.');
    if (!response.ok && !(target && target !== 'all' && response.status === 404)) throw new Error();
    if (target === 'all') return lockAccess('Все сеансы завершены.');
    if (target) {
      row.remove();
      setFeedback(sessionFeedback,'Сеанс завершён.');
    } else {
      const sessions = await response.json();
      if (run.signal.aborted) return;
      sessionList.replaceChildren(...sessions.map(deviceRow));
      setFeedback(sessionFeedback,'');
    }
  } catch {
    if (!run.signal.aborted) setFeedback(sessionFeedback,'Проверьте подключение и повторите попытку.',true);
  } finally {
    sessionRequest = undefined;
    buttons.forEach(button => button.disabled = false);
  }
}
sessionsPanel.ontoggle = () => { if (sessionsPanel.open) void manageSessions(); };
document.getElementById('refresh-sessions').onclick = () => manageSessions();
document.getElementById('logout-all').onclick = () => {
  if (confirm('Выйти со всех устройств, включая это? Для нового входа понадобится интернет.')) void manageSessions('all');
};

signOut.addEventListener('click', async () => {
  signOut.disabled = true;
  try {
    const response = await fetch('/api/session', { method: 'DELETE', signal: AbortSignal.timeout(10_000) });
    if (!response.ok) throw new Error('Logout failed');
    lockAccess();
  } catch {
    const feedback = document.getElementById('unlock-screen').hidden ? offlineStatus : document.getElementById('unlock-feedback');
    feedback.textContent = 'Для выхода подключитесь к интернету и попробуйте снова.';
  } finally {
    signOut.disabled = false;
  }
});

window.addEventListener('storage', (event) => {
  if (event.key === offlineAccessKey && !event.newValue && expiresOnDevice) lockAccess();
});

function resetForm() {
  const wasEditing = editor.contains(form);
  if (wasEditing) {
    favorites.after(form, feedback);
    editor.hidden = true;
    transactionFields.hidden = false;
    cardActions.hidden = false;
    backForm.hidden = false;
    document.getElementById('repeat').hidden = false;
    document.querySelector('#transaction-title').textContent = 'Карточка операции';
    if (transactionCard.open) actionToggle.focus();
  }
  editingExpense = undefined;
  form.reset();
  document.getElementById('moment').open = false;
  resizeAmount();
  configureKind();
  cancelEdit.hidden = true;
  time.required = true;
  editedMoment.date = false;
  editedMoment.time = false;
  manualCategory = false;
  manualSubcategory = false;
  autofillMoment();
  autofillCategories();
  if (wasEditing) resumeEntry();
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

function repeatTransaction(expense) {
  const targetKind = expense.kind === 'income' ? 'income' : 'expense';
  const draft = targetKind === formKind ? {amount:amount.value,comment:comment.value} : drafts.get(targetKind);
  if ((draft?.amount || draft?.comment) && !confirm('Заменить незаписанные данные в форме?')) return;
  transactionCard.close();
  navigateTo(expense.kind === 'income' ? 'incomes' : 'expenses');
  resetForm();
  category.value = expense.category;
  manualCategory = true;
  showSubcategories();
  subcategory.value = expense.subcategory ?? '';
  manualSubcategory = true;
  comment.value = expense.comment ?? '';
  commentSize();
  amount.value = (expense.amount / 100).toFixed(2).replace('.', ',');
  resizeAmount();
  previewLimit();
  setFeedback(feedback,'Проверьте сумму и подтвердите запись.');
  amountAction();
  amount.select();
}
document.getElementById('repeat').onclick = () => {
  const row = expenseHistory.find(record => record.id === transactionCard.dataset.id);
  if (row) repeatTransaction(row);
};

editButton.addEventListener('click', () => {
  const expense = expenseHistory.find(record => record.id === transactionCard.dataset.id);
  if (!expense || !accessGranted || save.disabled) return;
  rememberEntry();
  form.reset();
  document.getElementById('moment').open = false;
  editor.append(form, feedback);
  editor.hidden = false;
  transactionFields.hidden = true;
  cardActions.open = false;
  cardActions.hidden = true;
  backForm.hidden = true;
  document.getElementById('repeat').hidden = true;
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
  updateMomentLabel();
  resizeAmount();
  comment.value = expense.comment ?? '';
  commentSize();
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
  retryDelay = 1500;
  void requestSync();
}

cancelEdit.addEventListener('click', () => {
  resetForm();
  setFeedback(feedback, '');
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (save.disabled) return;
  if (!splitControls.hidden) {
    if (calculateShare()) useShare.click();
    else people.focus();
    return;
  }
  autofillMoment();
  const editing = editingExpense;
  const expense = {
    kind: formKind,
    id: editing?.id ?? crypto.randomUUID(),
    amount: entryAmount(amount.value),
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
    if (expense.amount === null) { amount.setAttribute('aria-invalid','true'); amount.focus(); }
    return;
  }

  save.disabled = true;
  cancelEdit.disabled = true;
  const previousLabel = save.textContent;
  save.textContent = 'Сохраняем…';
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
    if (!editing) drafts.delete(formKind);
    resetForm();
    if (editing) {
      setFeedback(feedback, '');
      transactionCard.close();
      setFeedback(historyFeedback, 'Изменения сохранены на устройстве.');
      navigateTo('history');
    } else {
      const receipt = formatTransaction(expense);
      setFeedback(feedback, 'Записано · ' + receipt.categoryLabel + ' · ' + receipt.amountLabel);
      if (matchMedia('(pointer:coarse)').matches) amount.blur();
      else amount.focus();
    }
    scheduleSync();
  } catch {
    setFeedback(feedback, 'Не удалось сохранить операцию на устройстве. Повторите попытку.', true);
  } finally {
    save.disabled = false;
    cancelEdit.disabled = false;
    if (save.textContent === 'Сохраняем…') save.textContent = previousLabel;
    amountAction();
  }
});

list.addEventListener('click', event => {
  const row = event.target.closest('tr');
  const expense = expenseHistory.find(record => record.id === row?.dataset.id);
  row?.querySelector("button")?.focus({preventScroll:true});
  openCard(expense);
});
function openCard(expense) {
  if (!accessGranted || !expense) return;
  renderTransactionCard(expense);
  document.getElementById('transaction-title').textContent = expense.kind === 'income' ? 'Доход' : 'Расход';
  const same = document.getElementById('same-note');
  same.hidden = !expense.comment;
  same.onclick = () => {
    filters.reset();
    search.value = expense.comment;
    renderHistory();
    transactionCard.close();
    window.scrollTo(0,0);
    search.focus({preventScroll:true});
  };
  pinEntry.textContent = favoriteIds.has(expense.id) ? 'Открепить' : 'Закрепить';
  transactionCard.dataset.id = expense.id;
  cardActions.open = false;
  transactionCard.showModal();
}

document.querySelector('#delete-transaction').addEventListener('click', async event => {
  const button = event.currentTarget;
  const expense = expenseHistory.find(record => record.id === transactionCard.dataset.id);
  if (!accessGranted || !expense || button.disabled) return;
  cardActions.open = false;
  actionToggle.focus();
  const view = formatTransaction(expense);
  if (!window.confirm('Удалить ' + view.type.toLowerCase() + ' ' + view.amountLabel + '?\n' + view.categoryLabel + ' · ' + view.dayLabel)) return;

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
  if (!accessGranted) void restoreAccess().catch(reportReadError);
  else void requestSync();
});
window.addEventListener('offline', () => {
  showConnection();
  void showExpenses().catch(reportReadError);
});
function pauseSync() {
  clearTimeout(reconnectTimer);
  retryRequested = false;
  syncing?.abort();
}
window.addEventListener('pagehide', pauseSync);
function checkSession() {
  if (expiresOnDevice && (expiresOnDevice <= Date.now() || !localStorage.getItem(offlineAccessKey))) {
    lockAccess('Войдите снова, чтобы продолжить.');
  }
  return accessGranted;
}
window.addEventListener('pageshow', (event) => {
  if (event.persisted && checkSession()) void requestSync();
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && checkSession()) {
    autofillMoment(true);
    void requestSync();
  }
});
setInterval(() => {
  if (document.hidden || !checkSession()) return;
  autofillMoment(true);
  if (!syncing && !syncFailed) void requestSync();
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

document.querySelector('.skip').onclick = event => {
  event.preventDefault();
  const lock = document.getElementById('unlock-screen');
  const target = accessGranted ? content : lock.hidden ? loginScreen : lock;
  target.tabIndex = -1;
  target.focus();
};

amount.addEventListener('input', () => {
  if (!amount.value && !splitControls.hidden) toggleSplit(false);
  if (amount.hasAttribute('aria-invalid')) {
    amount.removeAttribute('aria-invalid');
    setFeedback(feedback,'');
  }
});
form.addEventListener('reset', () => amount.removeAttribute('aria-invalid'));

function commentSize() {
  const meter = document.getElementById('remaining');
  const left = comment.maxLength - comment.value.length;
  meter.hidden = left > 40;
  meter.textContent = 'Осталось ' + left;
  comment.style.height = 'auto';
  if (comment.value) comment.style.height = Math.min(130,comment.scrollHeight) + 'px';
}
comment.addEventListener('input',commentSize);
form.addEventListener('reset',()=>queueMicrotask(commentSize));

search.addEventListener('keydown', event => {
  if (event.key === 'Escape' && search.value) {
    event.preventDefault();
    document.getElementById('clear-query').click();
  }
});

document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  const menu = document.querySelector('.row-menu[open]');
  if (!menu) return;
  menu.open = false;
  menu.querySelector('summary').focus();
});

document.addEventListener('click', event => {
  for (const menu of document.querySelectorAll('.row-menu[open]')) {
    if (!menu.contains(event.target)) menu.open = false;
  }
});

amount.addEventListener('input', () => { if (feedback.textContent.startsWith('Записано')) setFeedback(feedback,''); });

document.addEventListener('keydown', event => {
  if (!accessGranted || transactionCard.open || !(event.metaKey || event.ctrlKey) || event.code !== 'KeyK') return;
  event.preventDefault();
  navigateTo('history');
  search.select();
});
search.setAttribute('aria-keyshortcuts','Control+k Meta+k');

document.getElementById('find-link').onclick = () => {navigateTo('history');search.focus()};

const themePicker = document.getElementById('theme');
function applyTheme() {
  const dark = themePicker.value === 'dark' || (themePicker.value === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]').content = dark ? '#101527' : '#f4f6fb';
}
themePicker.value = localStorage.getItem('finance.theme') || 'system';
themePicker.onchange = () => {localStorage.setItem('finance.theme',themePicker.value);applyTheme()};
applyTheme();

matchMedia('(prefers-color-scheme: dark)').addEventListener('change',applyTheme);

for (const input of document.querySelectorAll('.entry-main input[name=amount]')) {
  input.enterKeyHint = 'done';
  if (input === amount) continue;
  input.addEventListener('keydown',event => {
    if (event.key === 'Enter' && !event.isComposing) {
      event.preventDefault();
      input.form.requestSubmit();
    }
  });
}

function amountAction() {
  if (editingExpense) return;
  const n = entryAmount(amount.value);
  const title = formKind === 'expense' ? 'Записать расход' : 'Записать доход';
  const value = n && (n/100).toLocaleString('ru-RU',{minimumFractionDigits:n%100 ? 2 : 0});
  save.textContent = n ? title + ' · ' + value + ' ₽' : title;
}
amount.addEventListener('input',amountAction);

document.getElementById('related').onclick = () => {
  const row = expenseHistory.find(record=>record.id===transactionCard.dataset.id);
  if (!row) return;
  filters.reset();
  fields.kind.value=row.kind || 'expense';
  refreshCategoryFilter();
  fields.category.value=row.category;
  renderHistory();
  transactionCard.close();
  search.focus({preventScroll:true});
  window.scrollTo(0,0);
};

for (const op of form.querySelectorAll('[data-op]')) {
  op.onclick = () => {
    if (/[+-]$/.test(amount.value)) amount.value = amount.value.slice(0,-1);
    if (entryAmount(amount.value) && amount.value.length < amount.maxLength) {
      amount.value += op.dataset.op;
      amount.dispatchEvent(new Event('input',{bubbles:true}));
    }
    amount.focus();
  };
}

const split = document.getElementById('split');
const splitControls = document.getElementById('split-controls');
const people = document.getElementById('people');
const useShare = document.getElementById('use-share');
function calculateShare() {
  const total = entryAmount(amount.value);
  const count = people.valueAsNumber;
  const share = splitAmount(total,count);
  useShare.disabled = !share;
  useShare.textContent = share ? 'Моя доля · ' + rubles.format(share/100) : 'Проверьте сумму и число';
  return share;
}
function toggleSplit(open) {
  splitControls.hidden = !open;
  split.setAttribute('aria-expanded',String(open));
  split.textContent = open ? 'Не делить' : 'Разделить';
  people.disabled = !open;
  save.hidden = open;
  if (!editingExpense) amountAction();
  if (open) { calculateShare(); people.focus(); people.select(); }
}
split.onclick = () => toggleSplit(splitControls.hidden);
people.oninput = calculateShare;
people.onkeydown = event => {
  if (event.key === 'Enter') { event.preventDefault(); useShare.click(); }
};
amount.addEventListener('input',()=>{if (!splitControls.hidden) calculateShare()});
useShare.onclick = () => {
  const value = calculateShare();
  if (!value) return;
  amount.value = (value/100).toFixed(2).replace('.',',');
  amount.dispatchEvent(new Event('input',{bubbles:true}));
  toggleSplit(false);
  amount.focus();
};
form.addEventListener('reset',()=>toggleSplit(false));
toggleSplit(false);

let lastCategory = '';
category.addEventListener('focus',()=>lastCategory=category.value);
category.addEventListener('change',event=>{
  if (category.value !== 'new') {lastCategory = category.value;return}
  event.stopImmediatePropagation();
  category.value = lastCategory || category.options[0].value;
  const scope = document.querySelector('#catalog [name=scope]');
  scope.value = formKind;
  document.querySelector('#catalog [name=key]').value = '';
  scope.dispatchEvent(new Event('change'));
  const back = document.getElementById('catalog-back');
  back.href = '#' + (formKind === 'income' ? 'incomes' : 'expenses');
  back.textContent = '‹ К записи операции';
  navigateTo('categories');
  document.querySelector('#catalog [name=label]').focus();
},true);
document.querySelector('.settings-row').addEventListener('click',()=>{
  const back = document.getElementById('catalog-back');
  back.href = '#settings';
  back.textContent = '‹ Профиль и настройки';
});

const retry = document.getElementById('retry-sync');
retry.onclick = async () => {
  retry.disabled = true;
  retry.textContent = 'Синхронизируем…';
  try {
    await requestSync();
  } finally {
    retry.disabled = false;
    retry.textContent = navigator.onLine ? 'Синхронизировать' : 'Нет сети · Повторить';
  }
};

document.querySelectorAll('#quick-day button').forEach((button,index)=>{
  button.onclick = () => {
    const current = new Date();
    current.setDate(current.getDate()-index);
    date.value = new Date(current.getTime()-current.getTimezoneOffset()*60000).toISOString().slice(0,10);
    date.dispatchEvent(new Event('input',{bubbles:true}));
    document.getElementById('moment').open = false;
    document.querySelector('#moment summary').focus();
  };
});

for (const link of document.querySelectorAll('[data-flow]')) {
  link.onclick = () => {
    filters.reset();
    fields.kind.value = link.dataset.flow;
    refreshCategoryFilter();
    fields.wholeMonth.value = document.getElementById('month').value;
    fields.wholeMonth.dispatchEvent(new Event('input',{bubbles:true}));
  };
}

const chartTabs = document.querySelectorAll('.chart-tabs button');
for (const button of chartTabs) {
  button.onclick = () => {
    for (const other of chartTabs) other.setAttribute('aria-pressed',String(other===button));
  };
}

const calculation = document.getElementById('calculation');
function showCalculation() {
  const expression = /[+-]/.test(amount.value);
  const total = entryAmount(amount.value);
  calculation.hidden = !expression;
  calculation.textContent = expression && total ? '= ' + rubles.format(total/100) : 'Завершите вычисление';
}
amount.addEventListener('input',showCalculation);
form.addEventListener('reset',()=>calculation.hidden=true);

const density = document.getElementById('density');
density.value = localStorage.getItem('finance.density') === 'compact' ? 'compact' : 'regular';
document.documentElement.dataset.density = density.value;
density.onchange = () => {
  document.documentElement.dataset.density = density.value;
  localStorage.setItem('finance.density',density.value);
};

const mathSwitch = document.getElementById('show-math');
mathSwitch.checked = localStorage.getItem('finance.math') !== 'off';
function showMathTools() {
  document.documentElement.classList.toggle('no-math',!mathSwitch.checked);
  if (!mathSwitch.checked) toggleSplit(false);
}
mathSwitch.onchange = () => {
  showMathTools();
  localStorage.setItem('finance.math',mathSwitch.checked ? 'on' : 'off');
};
showMathTools();
