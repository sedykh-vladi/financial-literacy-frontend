import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monthly, csv } from '../public/planning.js';

test('plan, credit repayments and net contributions use separate cash flows', () => {
  const date = '2026-11-08';
  const data = monthly('2026-11', [
    {id:'expected:2026-11:a',amount:700}, {id:'expected:2026-11:b',amount:300},
    {id:'plan:2026-11:home',amount:500}, {id:'plan:2026-11:portfolio',amount:300},
    {id:'plan:2026-11:loans',amount:250}, {id:'plan:2026-11:health',amount:999,isDeleted:true},
    {id:'investment:deposit:x',date,amount:300}, {id:'investment:withdraw:y',date,amount:120},
  ], [
    {kind:'income',date,amount:900}, {category:'home',date,amount:350},
    {category:'home',date,amount:300,deleted:true}, {category:'home',date:'2026-10-31',amount:900},
  ], [
    {date,amount:2000}, {date,loanId:'a',amount:250,interest:50},
    {date,loanId:'a',amount:200,status:'rejected'},
  ]);
  assert.equal(data.remaining,-50);
  assert.equal(data.expenses,350);
  assert.equal(data.invested,180);
  assert.equal(data.paid,250);
  assert.equal(data.available,120);
  assert.equal(data.limits.find(r=>r.key==='home').spent,350);
});

test('CSV preserves Cyrillic, delimiters and quotes and escapes formulas', () => {
  assert.equal(csv([['Кафе; "чай"', '=1+2','-12,50']]), '\uFEFF"Кафе; ""чай""";"\'=1+2";"-12,50"');
});
