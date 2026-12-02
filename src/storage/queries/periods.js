import { query } from '../db.js';

// First-in-first-covered: within a period, a tagged expense is excluded from
// its own category's regular budget as long as the period's running total
// hasn't reached its budget yet. The purchase that actually crosses the line
// is still fully covered; everything after that point counts fully against
// its own category, same as if it had never been tagged (see docs/BUDGET.md).
// Returns a plain { [transactionId]: boolean } map, used to keep category and
// month totals from double-counting trip spending.
export function periodCoverageMap(db) {
  const periods = query(db, 'SELECT id, amount FROM exceptional_periods');
  const budgetByPeriod = Object.fromEntries(periods.map((p) => [p.id, p.amount]));
  const taggedExpenses = query(
    db,
    `SELECT id, period_id, amount FROM transactions
     WHERE type = 'expense' AND period_id IS NOT NULL
     ORDER BY period_id, date ASC, id ASC`
  );

  const runningByPeriod = {};
  const covered = {};
  taggedExpenses.forEach((t) => {
    const budget = budgetByPeriod[t.period_id] ?? 0;
    const soFar = runningByPeriod[t.period_id] || 0;
    const isCovered = soFar < budget;
    covered[t.id] = isCovered;
    if (isCovered) runningByPeriod[t.period_id] = soFar + t.amount;
  });
  return covered;
}

// A per-period rollup for Budget, Summary, and the export: total spent
// (covered + overflow together), and a category breakdown that also shows
// how much of each category's total was overflow — "how much did I go over,
// and on what" reads straight off `byCategory`.
export function periodBreakdowns(db) {
  const periods = query(db, 'SELECT * FROM exceptional_periods ORDER BY start_date');
  const rows = query(
    db,
    `SELECT t.id, t.period_id, t.amount, t.date, t.category_id,
            c.label AS category_label, c.type AS category_type
     FROM transactions t
     LEFT JOIN categories c ON c.id = t.category_id
     WHERE t.type = 'expense' AND t.period_id IS NOT NULL
     ORDER BY t.period_id, t.date ASC, t.id ASC`
  );

  const entriesByPeriod = {};
  rows.forEach((r) => { (entriesByPeriod[r.period_id] = entriesByPeriod[r.period_id] || []).push(r); });

  return periods.map((p) => {
    const entries = entriesByPeriod[p.id] || [];
    let running = 0;
    const catMap = {};
    entries.forEach((e) => {
      const isCovered = running < p.amount;
      if (isCovered) running += e.amount;
      const key = e.category_id ?? 'uncategorized';
      const cat = catMap[key] || {
        categoryId: e.category_id,
        label: e.category_label || 'Uncategorized',
        type: e.category_type,
        total: 0,
        overflow: 0,
      };
      cat.total += e.amount;
      if (!isCovered) cat.overflow += e.amount;
      catMap[key] = cat;
    });
    const byCategory = Object.values(catMap).sort((a, b) => b.total - a.total);
    const total = byCategory.reduce((s, c) => s + c.total, 0);
    const overflowTotal = byCategory.reduce((s, c) => s + c.overflow, 0);

    return {
      id: p.id,
      name: p.name || 'Exceptional period',
      startDate: p.start_date,
      endDate: p.end_date,
      createdAt: p.created_at,
      budget: p.amount,
      total,
      coveredTotal: total - overflowTotal,
      overflowTotal,
      byCategory,
    };
  });
}

// A period is taggable for a given entry date from the day it was created
// through its end date — not its start date, so a flight bought weeks before
// a trip begins is still taggable (see docs/BUDGET.md).
export function taggablePeriods(periods, date) {
  if (!date) return [];
  return periods.filter((p) => date >= p.created_at && date <= p.end_date);
}
