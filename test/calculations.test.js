import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateRuleBasedCommission,
  getDriverMonthSummary,
} from "../calculations.js";

const trip = (freight, extra = {}) => ({
  id: `trip-${freight}`,
  driver: "Driver One",
  loadingDate: "2026-07-12",
  freight,
  ...extra,
});

test("fixed salary does not accidentally add commission", () => {
  const summary = getDriverMonthSummary(
    { name: "Driver One", salaryType: "fixed", salary: 20000, commissionRate: 10 },
    "2026-07",
    [trip(50000)],
  );

  assert.equal(summary.fixedSalary, 20000);
  assert.equal(summary.commissionEarned, 0);
  assert.equal(summary.grossPayable, 20000);
});

test("commission salary is calculated from matching trips only", () => {
  const summary = getDriverMonthSummary(
    { name: "Driver One", salaryType: "commission", commissionRate: 8 },
    "2026-07",
    [
      trip(10000),
      trip(5000, { driver: "Another Driver" }),
      trip(7000, { loadingDate: "2026-06-30" }),
    ],
  );

  assert.equal(summary.bookingAmount, 10000);
  assert.equal(summary.commissionEarned, 800);
  assert.equal(summary.grossPayable, 800);
});

test("hybrid fixed and commission plan applies both components", () => {
  const summary = getDriverMonthSummary(
    {
      name: "Driver One",
      salaryType: "fixed_commission",
      salary: 15000,
      commissionRate: 5,
    },
    "2026-07",
    [trip(20000)],
  );

  assert.equal(summary.fixedSalary, 15000);
  assert.equal(summary.commissionEarned, 1000);
  assert.equal(summary.grossPayable, 16000);
});

test("approved deductions and salary payments reduce remaining amount once", () => {
  const summary = getDriverMonthSummary(
    { name: "Driver One", salaryType: "fixed", salary: 10000 },
    "2026-07",
    [],
    [
      {
        id: "deduction",
        driverName: "Driver One",
        date: "2026-07-10",
        deductionSource: "driver_salary",
        amount: 500,
      },
      {
        id: "payment",
        driverName: "Driver One",
        date: "2026-07-20",
        category: "Driver Salary",
        amount: 4000,
      },
    ],
  );

  assert.equal(summary.netPayable, 9500);
  assert.equal(summary.paidSalary, 4000);
  assert.equal(summary.remainingThisMonth, 5500);
});

test("per-kilometre salary ignores invalid or negative odometer spans", () => {
  const summary = getDriverMonthSummary(
    {
      name: "Driver One",
      salaryType: "fixed_km",
      salary: 5000,
      kmRate: 4,
      salaryCalculationDate: "2026-01-01",
    },
    "2026-07",
    [],
    [],
    [],
    [
      { driverName: "Driver One", date: "2026-07-01", odometer: 1000 },
      { driverName: "Driver One", date: "2026-07-30", odometer: 1250 },
      { driverName: "Driver One", date: "2026-07-20", odometer: "invalid" },
    ],
  );

  assert.equal(summary.totalKmDriven, 250);
  assert.equal(summary.distanceEarnings, 1000);
  assert.equal(summary.grossPayable, 6000);
});

test("commission rules override the default rate and return trip details", () => {
  const result = calculateRuleBasedCommission(
    { name: "Driver One", salaryType: "commission", commissionRate: 5 },
    [trip(10000, { id: "matched", vehicleType: "Truck" }), trip(2000, { id: "default" })],
    [{
      id: "truck-rule",
      name: "Truck fixed payout",
      vehicleType: "Truck",
      commissionType: "fixed",
      commissionValue: 750,
      status: "active",
    }],
    { from: "2026-07-01", to: "2026-07-31" },
  );

  assert.equal(result.commissionEarned, 850);
  assert.deepEqual(
    result.details.map(({ bookingId, ruleName, earning }) => ({ bookingId, ruleName, earning })),
    [
      { bookingId: "matched", ruleName: "Truck fixed payout", earning: 750 },
      { bookingId: "default", ruleName: "Driver default", earning: 100 },
    ],
  );
});

test("historical salary schemes prevent commission on fixed and per-km months", () => {
  const result = calculateRuleBasedCommission(
    {
      name: "Driver One",
      salaryType: "commission",
      commissionRate: 9,
      salaryHistory: [
        { effectiveMonth: "2026-06", salaryType: "fixed", commissionRate: 0 },
        { effectiveMonth: "2026-07", salaryType: "fixed_km", commissionRate: 15 },
        { effectiveMonth: "2026-08", salaryType: "commission", commissionRate: 10 },
      ],
    },
    [
      trip(10000, { id: "june", loadingDate: "2026-06-15" }),
      trip(10000, { id: "july", loadingDate: "2026-07-15" }),
      trip(10000, { id: "august", loadingDate: "2026-08-15" }),
    ],
    [{ commissionType: "percentage", commissionValue: 50, status: "active" }],
    { from: "2026-06-01", to: "2026-08-31" },
  );

  assert.equal(result.commissionEarned, 5000);
  assert.deepEqual(result.details.map((item) => item.earning), [0, 0, 5000]);
});

test('only undecided expenses count toward pending salary deductions', () => {
  const submissions = ['pending', 'Pending Approval', 'approved', 'Rejected'].map(status => ({
    driverName: 'Driver One', date: '2026-07-12', status, amount: 50, deductionSource: 'driver_salary',
  }));
  const summary = getDriverMonthSummary({name:'Driver One',salaryType:'fixed',salary:1000},
    '2026-07', [], [], submissions);
  assert.equal(summary.pendingDeductions, 100);
});
