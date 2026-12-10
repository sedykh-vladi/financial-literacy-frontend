import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseRubles, suggestCategory, suggestSubcategory } from '../public/expense.js';

test('parses rubles to integer kopecks', () => {
  assert.equal(parseRubles('345,70'), 34_570);
  assert.equal(parseRubles('0.01'), 1);
  assert.equal(parseRubles('1,5'), 150);
  for (const invalid of ['0', '-10', '1.999', '1e3', '10000000000']) {
    assert.equal(parseRubles(invalid), null);
  }
});

test('suggests the most frequent category and breaks ties by last use', () => {
  const expenses = [
    { category: 'transport', addedAt: 100 },
    { category: 'transport', addedAt: 200 },
    { category: 'groceries', addedAt: 300 },
  ];
  assert.equal(suggestCategory([]), 'groceries');
  assert.equal(suggestCategory(expenses), 'transport');
  assert.equal(suggestCategory([...expenses, { category: 'groceries', addedAt: 400 }]), 'groceries');
});

test('prefills the most frequent subcategory for the selected category', () => {
  const expenses = [
    { category: 'transport', subcategory: 'taxi', addedAt: 100 },
    { category: 'transport', subcategory: 'taxi', addedAt: 200 },
    { category: 'transport', subcategory: 'fuel', addedAt: 300 },
    { category: 'transport', subcategory: null, addedAt: 400 },
    { category: 'groceries', subcategory: 'market', addedAt: 500 },
  ];
  assert.equal(suggestSubcategory([], 'transport'), 'public_transport');
  assert.equal(suggestSubcategory(expenses, 'transport'), 'taxi');
  assert.equal(suggestSubcategory(expenses, 'groceries'), 'market');
  assert.equal(suggestSubcategory(expenses, 'health'), 'pharmacy');
  assert.equal(suggestSubcategory([...expenses, { category: 'transport', subcategory: 'fuel', addedAt: 600 }], 'transport'), 'fuel');
});
