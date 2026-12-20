import test from 'node:test';
import assert from 'node:assert/strict';
import {getDriverMonthSummary} from '../calculations.js';
import {batteSummary} from '../batte.js';

const driver = {id:'a',name:'A',salaryType:'fixed_batte',salary:20000,commissionRate:10,batteRate:350};
const day = (date,rate)=>({driverId:'a',date,rate,batteDuty:true});
const pay = (date,amount)=>({driverId:'a',driverName:'A',category:'Driver Batte',date,amount});
const entries=[day('2026-03-01',300),day('2026-03-01',300),day('2026-03-02',350),
  {...day('2026-03-03',350),voided:true}, {...day('2026-03-04',350),driverId:'b'},
  pay('2026-03-01',150.75),{...pay('2026-03-02',125),status:'reversed'},pay('2026-04-01',499.25)];
test('only distinct marked duty dates earn the saved rate, separate from fixed pay',()=>{
  const result=getDriverMonthSummary(driver,'2026-03',[{date:'2026-03-02',driver:'A',freight:2000}],entries);
  assert.equal(result.dutyDays,2);
  assert.equal(result.batteEarned,650);
  assert.equal(result.grossPayable,20650);
  assert.equal(result.battePaid,150.75);
  assert.equal(result.remainingThisMonth,20499.25);
  assert.equal(result.batteDueToDate,499.25);
});
test('later payments clear carry without changing prior earnings or ordinary salary',()=>{
  const result=getDriverMonthSummary(driver,'2026-04',[],entries);
  assert.equal(result.batteDueToDate,0);
  assert.equal(result.battePaidToDate,650);
  assert.equal(result.batteEarned,0);
  assert.equal(result.paidSalary,0);
  assert.equal(result.remainingThisMonth,19500.75);
  assert.equal(batteSummary(driver,entries,'2026-03-02','2026-03-02').batteEarned,350);
});
