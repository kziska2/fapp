import { query, run } from '../db.js';
import { upsertMerchant } from './merchants.js';
import { upsertJob } from './jobs.js';
import { periodCoverageMap } from './periods.js';

export function addExpense(db, { date, amount, categoryId, necessary, merchantName, note, periodId }) {
  const merchantId = merchantName ? upsertMerchant(db, merchantName, date) : null;
  return run(
    db,
    `INSERT INTO transactions (date, type, amount, category_id, merchant_id, necessary, note, period_id)
     VALUES (?, 'expense', ?, ?, ?, ?, ?, ?)`,
    [date, amount, categoryId, merchantId, necessary, note || null, periodId ?? null]
  );
}

// Every income entry is a real, already-landed deposit — no expected/projected
// income field anywhere (docs/DAILY_LOG.md). Category (what kind of income)
// and Job (which specific source) are both kept — parallel to how an expense
// carries a Category and an optional merchant detail.
export function addIncome(db, { date, amount, jobName, incomeCategoryId, note }) {
  const jobId = upsertJob(db, jobName, date);
  return run(
    db,
    `INSERT INTO transactions (date, type, amount, job_id, income_category_id, note) VALUES (?, 'income', ?, ?, ?, ?)`,
    [date, amount, jobId, incomeCategoryId ?? null, note || null]
  );
}

export function updateExpense(db, id, { date, amount, categoryId, necessary, merchantName, note, periodId }) {
  const merchantId = merchantName ? upsertMerchant(db, merchantName, date) : null;
  run(
    db,
    `UPDATE transactions SET date = ?, amount = ?, category_id = ?, merchant_id = ?, necessary = ?, note = ?, period_id = ?
     WHERE id = ?`,
    [date, amount, categoryId, merchantId, necessary, note || null, periodId ?? null, id]
  );
}

export function updateIncome(db, id, { date, amount, jobName, incomeCategoryId, note }) {
  const jobId = upsertJob(db, jobName, date);
  run(
    db,
    `UPDATE transactions SET date = ?, amount = ?, job_id = ?, income_category_id = ?, note = ? WHERE id = ?`,
    [date, amount, jobId, incomeCategoryId ?? null, note || null, id]
  );
}

export function deleteTransaction(db, id) {
  run(db, 'DELETE FROM transactions WHERE id = ?', [id]);
}

export function listTransactionsForMonth(db, yyyymm) {
  return query(
    db,
    `SELECT t.*, c.label AS category_label, c.type AS category_type,
            m.name AS merchant_name, j.name AS job_name,
            ic.label AS income_category_label, ic.color AS income_category_color,
            ep.name AS period_name
     FROM transactions t
     LEFT JOIN categories c ON c.id = t.category_id
     LEFT JOIN merchants m ON m.id = t.merchant_id
     LEFT JOIN jobs j ON j.id = t.job_id
     LEFT JOIN income_categories ic ON ic.id = t.income_category_id
     LEFT JOIN exceptional_periods ep ON ep.id = t.period_id
     WHERE substr(t.date, 1, 7) = ?
     ORDER BY t.date DESC, t.id DESC`,
    [yyyymm]
  );
}

// Spending fully covered by an exceptional period's own budget is excluded
// here (see spendByCategoryForRange) so this stays consistent with the
// category rings it sits above on Daily Log — otherwise a covered trip
// purchase would inflate "spent this month" without any category budget
// accounting for it.
export function monthTotals(db, yyyymm) {
  const covered = periodCoverageMap(db);
  const rows = query(
    db,
    `SELECT id, type, amount FROM transactions WHERE substr(date, 1, 7) = ?`,
    [yyyymm]
  );
  let income = 0;
  let expense = 0;
  rows.forEach((r) => {
    if (r.type === 'income') income += r.amount;
    else if (r.type === 'expense' && !covered[r.id]) expense += r.amount;
  });
  return { income, expense };
}

// Used by both the Budget tab's spend-down tracker and Summary's category ring
// grid — a plain sum per category over an inclusive date range. A purchase
// that's covered by an exceptional period's own budget (see periods.js) is
// excluded here entirely — it counts against the period's budget, not its
// category's, unless/until the period itself runs over.
export function spendByCategoryForRange(db, startDate, endDate) {
  const covered = periodCoverageMap(db);
  const rows = query(
    db,
    `SELECT id, category_id, amount
     FROM transactions
     WHERE type = 'expense' AND date >= ? AND date <= ?`,
    [startDate, endDate]
  );
  const map = {};
  rows.forEach((r) => {
    if (covered[r.id]) return;
    map[r.category_id] = (map[r.category_id] || 0) + r.amount;
  });
  return map;
}

export function incomeForRange(db, startDate, endDate) {
  return query(
    db,
    `SELECT COALESCE(SUM(amount), 0) AS total FROM transactions WHERE type = 'income' AND date >= ? AND date <= ?`,
    [startDate, endDate]
  )[0].total;
}

// The Summary report's income-by-category breakdown — parallel to
// spendByCategoryForRange, joined to the category's label and color since
// the report needs both, not just the id.
export function incomeByCategoryForRange(db, startDate, endDate) {
  return query(
    db,
    `SELECT t.income_category_id AS categoryId, COALESCE(ic.label, 'Uncategorized') AS label,
            COALESCE(ic.color, 'var(--accent-income)') AS color, COALESCE(SUM(t.amount), 0) AS total
     FROM transactions t
     LEFT JOIN income_categories ic ON ic.id = t.income_category_id
     WHERE t.type = 'income' AND t.date >= ? AND t.date <= ?
     GROUP BY t.income_category_id`,
    [startDate, endDate]
  );
}

// The real span of logged activity — used to size "All time" averages
// against actual history instead of the sentinel 0000–9999 range.
export function transactionDateBounds(db) {
  const row = query(db, 'SELECT MIN(date) AS minDate, MAX(date) AS maxDate FROM transactions')[0];
  return { minDate: row?.minDate || null, maxDate: row?.maxDate || null };
}

// Summary's activity-record list — every expense and paycheck in the selected
// period (whatever week/month/year the period nav is on), newest first.
export function transactionsForRange(db, startDate, endDate) {
  return query(
    db,
    `SELECT t.*, c.label AS category_label, c.type AS category_type, m.name AS merchant_name, j.name AS job_name,
            ic.label AS income_category_label, ic.color AS income_category_color,
            ep.name AS period_name
     FROM transactions t
     LEFT JOIN categories c ON c.id = t.category_id
     LEFT JOIN merchants m ON m.id = t.merchant_id
     LEFT JOIN jobs j ON j.id = t.job_id
     LEFT JOIN income_categories ic ON ic.id = t.income_category_id
     LEFT JOIN exceptional_periods ep ON ep.id = t.period_id
     WHERE t.date >= ? AND t.date <= ?
     ORDER BY t.date DESC, t.id DESC`,
    [startDate, endDate]
  );
}
