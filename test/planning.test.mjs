import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dailyAllowance, monthly, csv, priorMonth } from '../public/planning.js';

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

test('divides remaining category budget across inclusive local dates', () => {
  assert.equal(dailyAllowance(3100,'2026-01','2025-12-29'),100);
  assert.equal(dailyAllowance(3100,'2026-01','2026-01-31'),3100);
  assert.equal(dailyAllowance(101,'2028-02','2028-02-28'),50);
  assert.equal(dailyAllowance(101,'2027-02','2027-02-28'),101);
  assert.equal(dailyAllowance(101,'2027-02','2027-03-01'),null);
  assert.equal(dailyAllowance(-100,'2027-02','2027-02-01'),null);
});

test('prior month rolls back the year without using the local time zone', () => {
  assert.equal(priorMonth('2026-01'),'2025-12');
  assert.equal(priorMonth('2024-03'),'2024-02');
});

test('does not count rejected, removed, or out-of-period items in a monthly total', () => {
  const date='2026-05-01';
  const data=monthly('2026-05',[
    {id:'plan:2026-05:groceries',label:'Еда',amount:2000,status:'rejected'},
    {id:'investment:deposit:x',date,amount:700,isDeleted:true},
    {id:'investment:withdraw:y',date,amount:500},
  ],[
    {kind:'income',date,amount:5000,status:'pending'},
    {kind:'expense',date,category:'home',amount:600},
    {kind:'expense',date,category:'home',amount:800,status:'rejected'},
  ],[{date:'2026-04-30',loanId:'loan',amount:400}]);
  assert.equal(data.available,4900);
  assert.equal(data.expenses,600);
  assert.equal(data.allocated,0);
});
