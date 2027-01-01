import { parseRubles } from './expense.js';
import { listLoanEntries, saveLoanEntry } from './storage.js';

const currency = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB' });
const money = amount => currency.format(amount / 100);
const dateLabel = date => date.split('-').reverse().join('.');
const statuses = { pending: ' · ожидает отправки', rejected: ' · отклонено при синхронизации', synced: '' };

export function setupLoans(scheduleSync) {
  const section = document.querySelector('#loans-screen');
  const create = section.querySelector('#loan-form');
  const payment = section.querySelector('#payment-form');
  const choices = payment.elements.loanId;
  const list = section.querySelector('#loan-list');
  const feedback = section.querySelector('#loan-feedback');
  let previousView;
  const createPanel = section.querySelector('#loan-create');
  function previewPayment() {
    const balance = Number(choices.selectedOptions[0]?.dataset.balance);
    const amount = parseRubles(payment.elements.amount.value);
    const raw = payment.elements.interest.value.trim();
    const interest = !raw || /^0(?:[.,]0{1,2})?$/.test(raw) ? 0 : parseRubles(raw);
    const after = balance - amount + interest;
    section.querySelector('#after-payment').textContent = !amount || !balance ? '' :
      interest === null || interest > amount || after < 0 ? 'Проверьте сумму и проценты' :
      after ? 'Останется выплатить ' + money(after) : 'Долг будет погашен';
  }
  payment.addEventListener('input',previewPayment);
  const updateDebt = () => {
    previewPayment();
    const balance = Number(choices.selectedOptions[0]?.dataset.balance);
    section.querySelector('#debt').textContent = balance ? 'Остаток ' + money(balance) : '';
  };
  choices.onchange = () => {
    payment.elements.amount.value = payment.elements.interest.value = '';
    updateDebt();
  };
  section.querySelector('#repay').onclick = () => {
    const balance = Number(choices.selectedOptions[0]?.dataset.balance);
    const interest = parseRubles(payment.elements.interest.value) || 0;
    payment.elements.amount.value = ((balance + interest)/100).toFixed(2).replace('.',',');
    previewPayment();
  };

  function today() {
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }
  create.elements.date.value = payment.elements.date.value = today();

  async function render() {
    const entries = await listLoanEntries();
    const view = JSON.stringify(entries);
    if (previousView === view) return;
    previousView = view;
    const selected = choices.value;
    const loans = entries.filter(row => !row.loanId);
    choices.replaceChildren();
    list.replaceChildren();
    let index = 1;
    while (loans.some(l => l.name === 'Кредит ' + index)) index++;
    create.elements.title.placeholder = 'Кредит ' + index;
    for (const loan of loans) {
      const payments = entries.filter(row => row.loanId === loan.id).sort((a,b) => b.date.localeCompare(a.date));
      const balance = payments.reduce((sum, row) => row.status === 'rejected' ? sum : sum - row.amount + row.interest, loan.amount);
      const card = document.createElement('article');
      card.className = 'card';
      const title = document.createElement('h2');
      title.textContent = loan.name;
      const initial = document.createElement('p');
      initial.textContent = `На ${dateLabel(loan.date)}: ${money(loan.amount)}${statuses[loan.status]}`;
      const remaining = document.createElement('strong');
      remaining.textContent = balance === 0 ? 'Кредит погашен' : `Остаток долга: ${money(balance)}`;
      const progress = document.createElement('progress');
      progress.max = loan.amount;
      progress.value = loan.amount - balance;
      progress.setAttribute('aria-label','Погашено основного долга · ' + loan.name);
      progress.setAttribute('aria-valuetext',money(loan.amount-balance) + ' из ' + money(loan.amount));
      card.append(title, initial, remaining, progress);
      for (const row of payments) {
        const line = document.createElement('p');
        line.textContent = `${dateLabel(row.date)} · Выплата ${money(row.amount)}${row.interest ? ', проценты ' + money(row.interest) : ''}${statuses[row.status]}`;
        card.append(line);
      }
      list.append(card);
      if (balance > 0 && loan.status !== 'rejected') {
        const option = new Option(loan.name, loan.id);
        option.dataset.balance = balance;
        option.dataset.start = loan.date;
        choices.add(option);
      }
    }
    if ([...choices.options].some(option => option.value === selected)) choices.value = selected;
    const card = section.querySelector('#payment-card');
    if (!choices.length) createPanel.open = true;
    else if (card.hidden && !create.elements.amount.value && !create.elements.title.value) createPanel.open = false;
    card.hidden = !choices.length;
    updateDebt();
  }

  for (const form of [create, payment]) {
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const button = form.querySelector('button');
      if (button.disabled) return;
      const fields = form.elements;
      const amount = parseRubles(fields.amount.value);
      const date = fields.date.value;
      const entry = { id: crypto.randomUUID(), amount, date, loanId: null, interest: 0, name: null, status: 'pending' };
      if (!amount) { fields.amount.focus(); feedback.textContent = 'Введите положительную сумму в рублях.'; return; }
      if (form === payment) {
        const rawInterest = fields.interest.value.trim();
        entry.interest = /^0(?:[.,]0{1,2})?$/.test(rawInterest) || !rawInterest ? 0 : parseRubles(rawInterest);
        const option = choices.selectedOptions[0];
        if (!option || entry.interest === null || entry.interest > amount || date < option.dataset.start ||
            amount - entry.interest > Number(option.dataset.balance)) {
          const invalidInterest = entry.interest === null || entry.interest > amount;
          const badDate = option && date < option.dataset.start;
          feedback.textContent = !option ? 'Выберите кредит.' : invalidInterest ? 'Проценты не могут превышать выплату.' :
            badDate ? 'Дата выплаты раньше начального остатка.' : 'Сумма без процентов превышает долг.';
          if (invalidInterest || badDate) payment.querySelector('details').open = true;
          (invalidInterest ? fields.interest : badDate ? fields.date : fields.amount).focus();
          return;
        }
        entry.loanId = option.value;
      } else {
        entry.name = fields.title.value.trim() || fields.title.placeholder;
      }
      button.disabled = true;
      try {
        await saveLoanEntry(entry);
        form.reset();
        fields.date.value = today();
        if (form === create) section.querySelector('#loan-create').open = false;
        feedback.textContent = form === create ? 'Кредит сохранён на устройстве.' : 'Выплата сохранена на устройстве.';
        await render();
        if (form === create) {
          choices.value = entry.id;
          choices.onchange();
        } else payment.querySelector('details').open = false;
        scheduleSync();
      } catch {
        feedback.textContent = 'Не удалось сохранить запись. Проверьте историю кредита.';
      } finally {
        button.disabled = false;
      }
    });
  }
  return render;
}
