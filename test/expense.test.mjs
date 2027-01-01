import assert from 'node:assert/strict';
import { test } from 'node:test';
import { entryAmount, parseRubles, searchTransactions, splitAmount, suggestCategory, suggestSubcategory } from '../public/expense.js';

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

test('accepts grouped rubles but rejects incomplete or malformed groups', () => {
  for (const gap of [' ', '\u00a0', '\u202f']) {
    assert.equal(parseRubles('1'+gap+'235'+gap+'001,02'),123500102);
    assert.equal(parseRubles('23'+gap+'00'),null);
    assert.equal(parseRubles('1234'+gap+'567'),null);
  }
  assert.equal(parseRubles('1  000'),null);
  assert.equal(parseRubles('1 000,123'),null);
});

test('adds and subtracts in kopecks, never evaluates free-form expressions', () => {
  assert.equal(entryAmount('0,1+0.20-0,01'),29);
  assert.equal(entryAmount('1 025 + 2,35 - 12'),101535);
  assert.equal(entryAmount('9 999 999 999,98 + 0,01'),999999999999);
  for (const bad of ['-2','5-5','1+','1++2','2+2x','1+0,001','2*7','9999999999,99+0,01']) {
    assert.equal(entryAmount(bad),null,bad);
  }
});

test('rounds a share to the nearest kopeck without creating a zero transaction', () => {
  assert.equal(splitAmount(10000,3),3333);
  assert.equal(splitAmount(101,2),51);
  assert.equal(splitAmount(1,3),null);
  for (const count of [NaN,0,1,1.1,100]) assert.equal(splitAmount(100,count),null);
});

test('search combines Russian text, dates, grouped rubles and numeric values', () => {
  const row = {category:'groceries',subcategory:'market',date:'2025-03-19',comment:'Мёд с фермы',amount:123450};
  for (const q of ['мед 19.03','мёд рынок','ПРОДУКТЫ 2025','1 234,50 ₽','1234.50']) {
    assert.equal(searchTransactions(q)(row),true,q);
  }
  assert.equal(searchTransactions('мед 21.03')(row),false);
  assert.equal(searchTransactions('мед')( {category:'salary',date:row.date,amount:900} ),false);
});
