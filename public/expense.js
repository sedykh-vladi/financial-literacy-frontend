export const categories = Object.freeze({
  groceries: 'Продукты',
  dining: 'Кафе и рестораны',
  transport: 'Транспорт',
  home: 'Дом',
  health: 'Здоровье',
  leisure: 'Досуг',
  other: 'Другое',
});

export const incomeCategories = Object.freeze({
  salary: 'Зарплата', freelance: 'Подработка', investments: 'Инвестиции', other_income: 'Другой доход',
});

export const subcategories = {
  salary: { pay: 'Оклад', advance: 'Аванс', bonus: 'Премия' },
  freelance: { project: 'Проект', consultation: 'Консультация' },
  investments: { interest: 'Проценты', dividends: 'Дивиденды' },
  other_income: { gift: 'Подарок', other_source: 'Другой источник' },
  groceries: { supermarket: 'Супермаркет', market: 'Рынок', grocery_delivery: 'Доставка продуктов' },
  dining: { cafe: 'Кафе', restaurant: 'Ресторан', takeaway: 'Доставка еды' },
  transport: { public_transport: 'Общественный транспорт', taxi: 'Такси', fuel: 'Топливо', parking: 'Парковка' },
  home: { rent: 'Аренда', utilities: 'Коммунальные услуги', household: 'Товары для дома', repair: 'Ремонт' },
  health: { pharmacy: 'Аптека', doctor: 'Врач', tests: 'Анализы' },
  leisure: { cinema: 'Кино', events: 'Мероприятия', hobbies: 'Хобби' },
  other: { gifts: 'Подарки', fees: 'Комиссии' },
};

export const maxCommentLength = 300;
const maxKopecks = 999_999_999_999;

function mostFrequent(expenses, field, choices) {
  const usage = new Map();
  for (const expense of expenses) {
    const value = expense[field];
    if (!Object.hasOwn(choices, value)) continue;
    const stats = usage.get(value) ?? { count: 0, lastUsed: 0 };
    stats.count += 1;
    stats.lastUsed = Math.max(stats.lastUsed, expense.addedAt ?? 0);
    usage.set(value, stats);
  }
  const ranked = [...usage].sort(([, a], [, b]) => b.count - a.count || b.lastUsed - a.lastUsed);
  return ranked[0]?.[0];
}

export function suggestCategory(expenses, kind = 'expense') {
  const choices = kind === 'income' ? incomeCategories : categories;
  return mostFrequent(expenses, 'category', choices) ?? Object.keys(choices)[0];
}

export function suggestSubcategory(expenses, category) {
  const choices = subcategories[category];
  const categoryExpenses = expenses.filter((expense) => expense.category === category);
  return mostFrequent(categoryExpenses, 'subcategory', choices) ?? Object.keys(choices)[0];
}

export function parseRubles(input) {
  const parts = /^(\d{1,10})(?:[,.](\d{1,2}))?$/.exec(input.trim());
  if (!parts) return null;

  const amount = Number(parts[1]) * 100 + Number((parts[2] ?? '').padEnd(2, '0'));
  return amount > 0 ? amount : null;
}

export function validExpenseId(id) {
  return typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id);
}

export function validExpense(expense) {
  if (!expense || typeof expense !== 'object') return false;
  const { id, amount, category, date, time, subcategory, comment } = expense;
  const choices = expense.kind === 'income' ? incomeCategories : categories;
  if (!validExpenseId(id)) return false;
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > maxKopecks) return false;
  if (typeof category !== 'string' || !Object.hasOwn(choices, category)) return false;
  if (typeof date !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(date)) return false;
  if (time != null && (typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))) return false;
  if (subcategory != null && (typeof subcategory !== 'string' || !Object.hasOwn(subcategories[category], subcategory))) return false;
  if (comment != null && (typeof comment !== 'string' || comment.length > maxCommentLength || comment.includes('\u0000'))) return false;

  const day = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(day.valueOf()) && day.toISOString().slice(0, 10) === date;
}
