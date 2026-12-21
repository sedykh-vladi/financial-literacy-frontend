import { categories, incomeCategories, subcategories, parseRubles } from './expense.js';
import { savePlanning } from './storage.js';

const currency = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB' });
const money = n => currency.format(n / 100);
const decimal = n => (n / 100).toFixed(2).replace('.', ',');
const sum = rows => rows.reduce((a, r) => a + r.amount, 0);
const net = row => row.id.startsWith('investment:deposit:') ? row.amount : -row.amount;
const buckets = () => ({ ...categories, loans: 'Выплаты по кредитам', portfolio: 'Инвестиции' });

export function monthly(month, records, transactions, loans) {
  const within = r => r.date.startsWith(month + '-') && r.status !== 'rejected' && !r.deleted;
  const active = records.filter(r => !r.isDeleted && r.status !== 'rejected');
  const expected = active.filter(r => r.id.startsWith(`expected:${month}:`));
  const movements = active.filter(r => r.id.startsWith('investment:') && within(r));
  const payments = loans.filter(r => r.loanId && within(r));
  const rows = transactions.filter(within);
  const income = sum(rows.filter(r => r.kind === 'income'));
  const spending = rows.filter(r => r.kind !== 'income');
  const expenses = sum(spending);
  const invested = movements.reduce((a,r) => a + net(r), 0);
  const actual = { loans: sum(payments), portfolio: invested };
  for (const r of spending) actual[r.category] = (actual[r.category] ?? 0) + r.amount;
  const limits = Object.entries(buckets()).map(([key,title]) => {
    const record = active.find(r => r.id === `plan:${month}:${key}`);
    return { key, title, record, amount: record?.amount ?? 0, spent: actual[key] ?? 0 };
  });
  const planned = sum(expected);
  const allocated = sum(limits);
  return { expected, limits, planned, allocated, remaining: planned - allocated,
    income, expenses, invested, paid: actual.loans, available: income - expenses - actual.loans - invested,
    rows, payments, movements };
}

export function csv(rows) {
  function field(value) {
    let str = String(value ?? '');
    if (/^\s*[=+@-]/.test(str) && !/^-\d+,\d\d$/.test(str)) str = "'" + str;
    return '"' + str.replaceAll('"','""') + '"';
  }
  return '\uFEFF' + rows.map(row => row.map(field).join(';')).join('\r\n');
}

function download(name, rows) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv(rows)], { type: 'text/csv;charset=utf-8' }));
  a.download = name + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

function historyRows(rows) {
  return [['Дата','Время','Тип','Категория','Подкатегория','Комментарий','Сумма, ₽','В том числе проценты, ₽'],
    ...rows.map(r => [r.date, r.time, r.kind === 'income' ? 'Доход' : 'Расход',
      (r.kind === 'income' ? incomeCategories : categories)[r.category], subcategories[r.category]?.[r.subcategory],
      r.comment, decimal(r.amount)])];
}

export function exportHistory(rows) {
  download('history', historyRows(rows));
}

function exportMonth(month, data, loans, figures) {
  download(month, [
    ['Месяц',month], ...figures.map(([title,n]) => [title,decimal(n)]),
    [], ['Источник','Ожидаемый доход, ₽'], ...data.expected.map(r => [r.label,decimal(r.amount)]),
    [], ['Категория','Назначение','Лимит, ₽','Факт, ₽','Остаток, ₽'],
    ...data.limits.map(r => [r.title,r.record?.label,decimal(r.amount),decimal(r.spent),decimal(r.amount-r.spent)]),
    [], ...historyRows(data.rows),
    ...data.payments.map(r => [r.date,'','Выплата по кредиту',loans.find(l => l.id === r.loanId)?.name,
      '','',decimal(r.amount),decimal(r.interest ?? 0)]),
    ...data.movements.map(r => [r.date,'',net(r)>0?'Пополнение':'Вывод','Инвестиции','',r.label,decimal(r.amount)]),
  ]);
}

function add(parent, tag, value, style = '') {
  const el = document.createElement(tag);
  el.textContent = value;
  el.className = style;
  parent.append(el);
  return el;
}

export function drawTrend(container, rows, from, to) {
  container.replaceChildren();
  if (!rows.length) return;
  const days = rows.map(r => r.date).sort();
  const byMonth = Date.parse(to || days.at(-1)) - Date.parse(from || days[0]) > 45 * 86400000;
  const groups = new Map();
  const start = new Date(from || days[0]);
  const end = new Date(to || days.at(-1));
  if (byMonth) start.setUTCDate(1);
  // Fill short gaps without generating thousands of empty rows for broad custom ranges.
  if (end - start < 366 * 10 * 86400000) {
    while (start <= end) {
      groups.set(start.toISOString().slice(0, byMonth ? 7 : 10), 0);
      if (byMonth) start.setUTCMonth(start.getUTCMonth() + 1);
      else start.setUTCDate(start.getUTCDate() + 1);
    }
  }
  for (const r of rows) {
    const key = r.date.slice(0, byMonth ? 7 : 10);
    groups.set(key, (groups.get(key) ?? 0) + r.amount);
  }
  add(container, 'h3', byMonth ? 'Расходы по месяцам' : 'Расходы по дням');
  const max = Math.max(...groups.values());
  const bars = add(container,'div','','bars');
  const caption = add(container,'p','','bar-caption');
  const keys = [...groups.keys()].sort();
  let active;
  for (const [i,key] of keys.entries()) {
    const value = groups.get(key);
    const [year, month, day] = key.split('-');
    const label = day ? day + '.' + month : month + '.' + year.slice(2);
    const column = add(bars,'button','','trend-row');
    const bar = add(column,'span','','bar');
    bar.style.height = (100 * value / max) + '%';
    if (!(i % Math.ceil(keys.length / 6))) add(column,'small',label);
    column.title = label + ' · ' + money(value);
    column.setAttribute('aria-label',column.title);
    const select = () => {
      active?.classList.remove('selected');
      column.classList.add('selected');
      active = column;
      caption.textContent = column.title;
    };
    column.onclick = column.onfocus = select;
    if (value === max) select();
  }
}

export function options(select, choices, first) {
  const previous = select.value;
  select.replaceChildren(...(first ? [new Option(first,'')] : []),
    ...Object.entries(choices).map(([id,label]) => new Option(label,id)));
  if (Object.hasOwn(choices,previous)) select.value = previous;
}

export function setupPlanning(refresh, scheduleSync) {
  const byId = id => document.getElementById(id);
  const catalog = byId('catalog').elements;
  const allocation = byId('allocation').elements;
  const investment = byId('investment').elements;
  const month = byId('month');
  const now = new Date();
  investment.date.value = new Date(now.getTime() - now.getTimezoneOffset()*60000).toISOString().slice(0,10);
  const requestedMonth = new URLSearchParams(location.search).get('month');
  month.value = /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(requestedMonth) ? requestedMonth : investment.date.value.slice(0,7);
  let snapshot, dictionary, data;

  function catalogChoices() {
    return catalog.scope.value === 'sub' ? subcategories[catalog.parent.value] :
      catalog.scope.value === 'income' ? incomeCategories : categories;
  }
  function updateCatalog() {
    catalog.parent.labels[0].hidden = catalog.scope.value !== 'sub';
    options(catalog.key,catalogChoices(),'＋ Добавить');
    catalog.label.value = catalogChoices()[catalog.key.value] ?? '';
  }
  function fillLimit() {
    const row = data?.limits.find(r => r.key === allocation.bucket.value)?.record;
    allocation.label.value = row?.label ?? '';
    allocation.amount.value = row ? decimal(row.amount) : '';
  }
  catalog.scope.onchange = catalog.parent.onchange = catalog.key.onchange = updateCatalog;
  allocation.bucket.onchange = fillLimit;
  let selectedMonth = month.value;
  month.onchange = async () => {
    if (!month.checkValidity()) {
      month.value = selectedMonth;
      return;
    }
    selectedMonth = month.value;
    for (const id of ['expected','allocation']) byId(id).querySelector('p').textContent = '';
    for (const section of document.querySelectorAll('#plan-screen details')) section.open = false;
    byId('expected').reset();
    delete byId('expected').dataset.id;
    byId('expected').querySelector('button').textContent = 'Добавить доход в план';
    await refresh();
    fillLimit();
  };

  function shiftMonth(delta) {
    const next = new Date(selectedMonth + '-01T00:00:00Z');
    next.setUTCMonth(next.getUTCMonth() + delta);
    if (next.getUTCFullYear() < 1000 || next.getUTCFullYear() > 9999) return;
    month.value = next.toISOString().slice(0,7);
    month.onchange();
  }
  byId('month-prev').onclick = () => shiftMonth(-1);
  byId('month-next').onclick = () => shiftMonth(1);

  function overview() {
    const date = new Date(selectedMonth + '-01T00:00:00Z');
    byId('overview-period').textContent = date.toLocaleString('ru-RU',{month:'long', timeZone:'UTC'}) + ' ' + selectedMonth.slice(0,4);
    for (const [id,value] of [['net',data.available],['income',data.income],['expenses',data.expenses]]) {
      byId('overview-' + id).textContent = (value/100).toLocaleString('ru-RU') + ' ₽';
    }
    byId('overview-note').textContent = data.paid || data.invested ? 'Остаток учитывает выплаты и движение инвестиций' : '';
  }

  async function commit(row) {
    await savePlanning(row);
    await refresh();
    scheduleSync();
  }
  function bind(id, make, done) {
    const form = byId(id);
    const feedback = form.querySelector('p');
    form.oninput = () => feedback.textContent = '';
    form.onsubmit = async event => {
      event.preventDefault();
      const f = form.elements;
      const label = f.label.value.trim() || (id === 'investment' ? f.label.placeholder : '');
      const amount = f.amount && parseRubles(f.amount.value);
      if (f.amount && !amount) return feedback.textContent = 'Введите положительную сумму с точностью до копеек.';
      if (id !== 'allocation' && !label) return feedback.textContent = 'Укажите название.';
      if (['allocation','expected'].includes(id) && !month.reportValidity()) return;
      if (id === 'investment' && !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(f.date.value)) {
        feedback.textContent = 'Укажите дату движения.';
        return;
      }
      const row = make(f, label, amount);
      if (!row) return feedback.textContent = 'Такое название уже есть.';
      const button = form.querySelector('button');
      button.disabled = true;
      try {
        await commit(row);
        done(form);
        feedback.textContent = 'Сохранено на устройстве.';
      } catch {
        feedback.textContent = 'Не удалось сохранить. Проверьте доступ к хранилищу.';
      } finally { button.disabled = false; }
    };
  }
  bind('profile', (f,label) => ({ id: 'profile:local:name', label }), () => {});
  bind('catalog', (f,label) => {
    if (Object.entries(catalogChoices()).some(([key,name]) =>
      key !== f.key.value && name.toLowerCase() === label.toLowerCase())) return;
    const prefix = f.scope.value === 'sub' ? 'sub:' + f.parent.value : 'category:' + f.scope.value;
    return { id: prefix + ':' + (f.key.value || crypto.randomUUID()), label };
  }, () => { catalog.key.value = ''; updateCatalog(); });
  bind('expected', (f,label,amount) => ({
    id: byId('expected').dataset.id || `expected:${month.value}:${crypto.randomUUID()}`, label, amount,
  }), form => {
    form.reset();
    delete form.dataset.id;
    form.querySelector('button').textContent = 'Добавить доход в план';
  });
  bind('allocation', (f,label,amount) => ({ id: `plan:${month.value}:${f.bucket.value}`,
    label: label || buckets()[f.bucket.value], amount }), fillLimit);
  for (const option of investment.direction) option.onchange = () => {
    byId('investment').querySelector('button').textContent =
      option.value === 'deposit' ? 'Записать пополнение' : 'Записать вывод';
  };
  bind('investment', (f,label,amount) => ({ id: `investment:${f.direction.value}:${crypto.randomUUID()}`,
    label, amount, date: f.date.value }), form => form.elements.amount.value = '');

  function figure(parent, title, amount) {
    const line = add(parent,'div','','figure');
    add(line,'span',title);
    add(line,'b',money(amount),amount < 0 ? 'negative' : '');
  }
  function actions(parent,row,edit) {
    const menu = add(parent,'details','','row-menu');
    const trigger = add(menu,'summary','⋯');
    trigger.setAttribute('aria-label','Действия · ' + row.label);
    const group = add(menu,'div','','line-actions');
    group.onclick = () => menu.open = false;
    if (edit) add(group,'button','Изменить','cancel-edit').onclick = edit;
    add(group,'button','Удалить','cancel-edit').onclick = async () => {
      if (!confirm('Удалить «' + row.label + '»?')) return;
      try {
        await commit({ ...row, isDeleted: true });
        if (row.id === byId('expected').dataset.id) month.onchange();
        if (row.id.startsWith('plan:')) fillLimit();
      } catch { alert('Не удалось удалить запись.'); }
    };
  }

  return function render(records, transactions, loans) {
    const view = JSON.stringify([month.value,records,transactions,loans]);
    if (snapshot === view) return false;
    const name = records.find(r => r.id === 'profile:local:name')?.label;
    const field = byId('profile').elements.label;
    if (field.dataset.saved !== (name ?? '')) {
      if (!field.value || field.value === field.dataset.saved || field.value.trim() === name) field.value = name ?? '';
      field.dataset.saved = name ?? '';
      byId('profile-name').textContent = name || 'Профиль';
      if (name) byId('avatar').textContent = Array.from(name)[0].toUpperCase();
    }
    const names = records.filter(r => /^(category|sub):/.test(r.id));
    const next = JSON.stringify(names.map(r => [r.id,r.label]));
    const changed = next !== dictionary;
    if (changed) {
      for (const {id,label} of names) {
        const [type, group, key] = id.split(':');
        if (type === 'sub') (subcategories[group] ??= {})[key] = label;
        else {
          (group === 'income' ? incomeCategories : categories)[key] = label;
          subcategories[key] ??= {};
        }
      }
      options(catalog.parent,categories);
      options(allocation.bucket,buckets());
      updateCatalog();
      dictionary = next;
    }
    const previous = data;
    data = monthly(month.value, records, transactions, loans);
    overview();
    if (!previous || JSON.stringify(previous.limits.map(r=>r.record)) !== JSON.stringify(data.limits.map(r=>r.record))) fillLimit();
    const figures = [['Нераспределено',data.remaining],['Ожидаемый доход',data.planned],['Распределено',data.allocated],
      ['Доходы',data.income],['Расходы',data.expenses],
      ['Доходы минус расходы',data.income-data.expenses],['Выплаты по кредитам',data.paid],
      ['Взносы за вычетом вывода',data.invested],['Фактический остаток',data.available]];
    const balance = byId('balance');
    balance.replaceChildren();
    add(balance,'span',data.remaining < 0 ? 'Не хватает по плану' : 'Нераспределено');
    add(balance,'strong',money(Math.abs(data.remaining)),data.remaining < 0 ? 'deficit' : '');
    for (const [title,n] of figures.slice(1)) figure(balance,title,n);
    byId('export-month').onclick = () => exportMonth(month.value,data,loans,figures);
    const sources = byId('sources');
    sources.replaceChildren();
    for (const row of data.expected) {
      const line = add(sources,'div','','finance-line');
      figure(line,row.label,row.amount);
      actions(line,row,() => {
        const form = byId('expected');
        form.closest('details').open = true;
        form.dataset.id = row.id;
        form.elements.label.value = row.label;
        form.elements.amount.value = decimal(row.amount);
        form.querySelector('button').textContent = 'Сохранить доход в плане';
        form.elements.label.focus();
      });
    }
    const limits = byId('limits');
    limits.replaceChildren();
    for (const r of data.limits) {
      if (!r.record && !r.spent) continue;
      const line = add(limits,'div','','finance-line');
      const remaining = r.amount-r.spent;
      const title = add(line,'div','','limit-heading');
      add(title,'b',r.title);
      add(title,'span',r.amount ? (remaining < 0 ? 'Сверх лимита ' : 'Осталось ') + money(Math.abs(remaining)) : 'Без лимита',
        remaining < 0 && r.amount ? 'negative' : '');
      const bar = add(line,'progress','');
      bar.setAttribute('aria-label',r.title);
      bar.max = r.amount || 1;
      bar.value = r.amount ? Math.max(0, r.spent) : 0;
      if (remaining < 0) bar.className = 'over';
      add(line,'small','Факт ' + money(r.spent) + (r.amount ? ' из ' + money(r.amount) : ''));
      if (r.record && r.record.label !== r.title) add(line,'small',r.record.label);
      const edit = () => {
        byId('allocation').closest('details').open = true;
        allocation.bucket.value = r.key;
        fillLimit();
        allocation.amount.focus();
        allocation.amount.select();
      };
      if (r.record) actions(line,r.record,edit);
      else add(line,'button','Задать лимит','cancel-edit').onclick = edit;
    }
    const movements = records.filter(r => !r.isDeleted && r.id.startsWith('investment:')).sort((a,b)=>b.date.localeCompare(a.date));
    const accounts = [...new Set(movements.filter(r => r.status !== 'rejected').map(r => r.label))];
    byId('accounts').replaceChildren(...accounts.map(name => new Option(name,name)));
    investment.label.placeholder = accounts[0] || 'Брокерский счёт';
    const total = byId('invest-total');
    total.replaceChildren();
    add(total,'span','Чистые взносы за всё время');
    add(total,'strong',money(movements.filter(r => r.status !== 'rejected').reduce((a,r)=>a+net(r),0)));
    const list = byId('movements');
    list.replaceChildren();
    list.hidden = !movements.length;
    for (const row of movements) {
      const line = add(list,'div','','finance-line');
      add(line,'small',row.date.split('-').reverse().join('.') + (net(row)>0?' · Пополнение':' · Вывод'));
      figure(line,row.label,net(row));
      actions(line,row);
    }
    snapshot = view;
    return changed;
  };
}
