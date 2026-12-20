// Duty amounts are immutable rate snapshots. Payments use their actual posting date.
export function batteSummary(driver, records, from, to) {
  const days = new Map();
  const payments = [];
  for (const entry of records) {
    if (!driver.id || entry.driverId !== driver.id || !entry.date || entry.date > to ||
        entry.voided || entry.reversed || ['cancelled','canceled','reversed','void'].includes(String(entry.status).toLowerCase())) continue;
    if (entry.batteDuty === true) days.set(entry.date, entry);
    else if (entry.category === 'Driver Batte') payments.push(entry);
  }
  const sum = (rows, field) => rows.reduce((n,r) => n + Math.round(Number(r[field] || 0) * 100), 0);
  const duties = [...days.values()];
  const selected = duties.filter(d => d.date >= from);
  const earned = sum(duties, 'rate');
  const paid = sum(payments, 'amount');
  return {
    dutyDays: selected.length,
    dutyDates: selected.map(d => d.date).sort(),
    batteEarned: sum(selected,'rate') / 100,
    battePaid: sum(payments.filter(p => p.date >= from),'amount') / 100,
    batteEarnedToDate: earned / 100,
    battePaidToDate: paid / 100,
    batteDueToDate: (earned - paid) / 100,
  };
}
