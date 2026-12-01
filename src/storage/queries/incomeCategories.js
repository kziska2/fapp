import { query, run } from '../db.js';

const PALETTE = ['var(--inccat-1)', 'var(--inccat-2)', 'var(--inccat-3)', 'var(--inccat-4)', 'var(--inccat-5)', 'var(--inccat-6)'];

export function listIncomeCategories(db) {
  return query(db, 'SELECT * FROM income_categories ORDER BY sort_order');
}

// Color is assigned once here, cycling through the fixed palette by how many
// categories already exist — never derived from the label, so a rename can't
// change it.
export function addIncomeCategory(db, label) {
  const row = query(db, 'SELECT COALESCE(MAX(sort_order), -1) AS m, COUNT(*) AS n FROM income_categories')[0];
  const color = PALETTE[row.n % PALETTE.length];
  return run(db, 'INSERT INTO income_categories (label, color, sort_order) VALUES (?, ?, ?)', [label, color, row.m + 1]);
}

export function renameIncomeCategory(db, id, label) {
  run(db, 'UPDATE income_categories SET label = ? WHERE id = ?', [label, id]);
}

// Existing income entries keep their (now-orphaned) income_category_id, same
// precedent as deleting an expense category (categories.js).
export function deleteIncomeCategory(db, id) {
  run(db, 'DELETE FROM income_categories WHERE id = ?', [id]);
}
