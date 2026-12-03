import initSqlJs from 'sql.js';

let SQL = null;

async function loadSql() {
  if (!SQL) {
    SQL = await initSqlJs({ locateFile: (file) => `${import.meta.env.BASE_URL}${file}` });
  }
  return SQL;
}

const SCHEMA = `
CREATE TABLE categories (
  id INTEGER PRIMARY KEY,
  label TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('necessary', 'discretionary', 'savings')),
  sort_order INTEGER NOT NULL
);

CREATE TABLE merchants (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  first_seen TEXT NOT NULL,
  last_seen TEXT NOT NULL
);

CREATE TABLE jobs (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  first_seen TEXT NOT NULL,
  last_seen TEXT NOT NULL
);

-- A recurring rule, not a transaction itself — materializeDueRecurring() turns
-- a due occurrence into a normal row in transactions (recurring_id links back
-- here), so a generated entry is indistinguishable from a manually logged one
-- everywhere else in the app (budget rings, search, edit, delete).
CREATE TABLE recurring_expenses (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  amount REAL NOT NULL,
  category_id INTEGER NOT NULL REFERENCES categories(id),
  necessary TEXT NOT NULL CHECK (necessary IN ('necessary', 'discretionary')),
  frequency TEXT NOT NULL CHECK (frequency IN ('weekly', 'monthly')),
  anchor_day INTEGER NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT,
  occurrences_total INTEGER,
  occurrences_done INTEGER NOT NULL DEFAULT 0,
  next_due_date TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE transactions (
  id INTEGER PRIMARY KEY,
  date TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('expense', 'income')),
  amount REAL NOT NULL,
  category_id INTEGER REFERENCES categories(id),
  merchant_id INTEGER REFERENCES merchants(id),
  job_id INTEGER REFERENCES jobs(id),
  necessary TEXT CHECK (necessary IN ('necessary', 'discretionary')),
  note TEXT,
  recurring_id INTEGER REFERENCES recurring_expenses(id),
  income_category_id INTEGER REFERENCES income_categories(id),
  period_id INTEGER REFERENCES exceptional_periods(id)
);

-- Separate from categories (which is expense-only: necessary/discretionary/
-- savings) since income categories have no budget line and no type split —
-- just a label and a stable color, assigned once at creation so it survives
-- renames.
CREATE TABLE income_categories (
  id INTEGER PRIMARY KEY,
  label TEXT NOT NULL,
  color TEXT NOT NULL,
  sort_order INTEGER NOT NULL
);

CREATE TABLE budget_lines (
  id INTEGER PRIMARY KEY,
  category_id INTEGER NOT NULL UNIQUE REFERENCES categories(id),
  amount_monthly REAL NOT NULL DEFAULT 0
);

-- created_at (not start_date) is the floor for which purchases can be tagged
-- to this period — set once, at creation, so buying a flight weeks before a
-- trip starts is taggable, but a purchase from before the period existed
-- isn't retroactively eligible.
CREATE TABLE exceptional_periods (
  id INTEGER PRIMARY KEY,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  name TEXT,
  amount REAL NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE investments (
  id INTEGER PRIMARY KEY,
  date TEXT NOT NULL,
  ticker TEXT NOT NULL,
  shares REAL NOT NULL,
  cost_per_share REAL NOT NULL,
  account_type TEXT NOT NULL,
  investment_type TEXT NOT NULL,
  note TEXT
);

-- Single-row-per-key settings: manual income override (nullable = use real income),
-- the retirement calculator's saved defaults, schema bookkeeping.
CREATE TABLE app_settings (
  key TEXT PRIMARY KEY,
  value TEXT
);

CREATE TABLE saved_searches (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  filters TEXT NOT NULL
);
`;

// Vaults created before a table existed have that table missing from their
// serialized bytes — sql.js loads exactly what was saved, no migration on its
// own. IF NOT EXISTS backfills new tables into already-encrypted vaults
// without touching anything that's already there.
function migrate(db) {
  db.run(`
    CREATE TABLE IF NOT EXISTS saved_searches (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      filters TEXT NOT NULL
    );
  `);
  db.run(`
    CREATE TABLE IF NOT EXISTS recurring_expenses (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      amount REAL NOT NULL,
      category_id INTEGER NOT NULL REFERENCES categories(id),
      necessary TEXT NOT NULL CHECK (necessary IN ('necessary', 'discretionary')),
      frequency TEXT NOT NULL CHECK (frequency IN ('weekly', 'monthly')),
      anchor_day INTEGER NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT,
      occurrences_total INTEGER,
      occurrences_done INTEGER NOT NULL DEFAULT 0,
      next_due_date TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1
    );
  `);
  // sql.js has no ALTER TABLE ... ADD COLUMN IF NOT EXISTS, so check first —
  // vaults saved before recurring_id existed would otherwise fail this every open.
  const txCols = query(db, 'PRAGMA table_info(transactions)').map((c) => c.name);
  if (!txCols.includes('recurring_id')) {
    db.run('ALTER TABLE transactions ADD COLUMN recurring_id INTEGER REFERENCES recurring_expenses(id)');
  }

  const hadIncomeCategories = query(db, "SELECT name FROM sqlite_master WHERE type='table' AND name='income_categories'").length > 0;
  db.run(`
    CREATE TABLE IF NOT EXISTS income_categories (
      id INTEGER PRIMARY KEY,
      label TEXT NOT NULL,
      color TEXT NOT NULL,
      sort_order INTEGER NOT NULL
    );
  `);
  // A vault from before this table existed gets the same starter presets a
  // brand-new vault would — otherwise logging a paycheck has nothing to pick.
  if (!hadIncomeCategories) seedDefaultIncomeCategories(db);
  if (!txCols.includes('income_category_id')) {
    db.run('ALTER TABLE transactions ADD COLUMN income_category_id INTEGER REFERENCES income_categories(id)');
  }
  if (!txCols.includes('period_id')) {
    db.run('ALTER TABLE transactions ADD COLUMN period_id INTEGER REFERENCES exceptional_periods(id)');
  }

  const periodCols = query(db, 'PRAGMA table_info(exceptional_periods)').map((c) => c.name);
  if (!periodCols.includes('created_at')) {
    db.run('ALTER TABLE exceptional_periods ADD COLUMN created_at TEXT');
    // An existing period's tagging window has to start somewhere — its own
    // start date is the closest honest stand-in for "whenever it was made."
    db.run('UPDATE exceptional_periods SET created_at = start_date WHERE created_at IS NULL');
  }
}

// Matches the preset list in docs/DATA_MODEL.md.
const DEFAULT_CATEGORIES = [
  ['Rent', 'necessary'],
  ['Utilities', 'necessary'],
  ['Transportation', 'necessary'],
  ['Groceries', 'necessary'],
  ['Eating out / order in', 'discretionary'],
  ['Health', 'necessary'],
  ['Dependents', 'necessary'],
  ['Supplies', 'necessary'],
  ['Fun', 'discretionary'],
  ['Entertainment', 'discretionary'],
  ['Debts', 'necessary'],
  ['Education', 'necessary'],
  ['Giving', 'discretionary'],
  ['Retirement saving', 'savings'],
  ['Short term savings', 'savings'],
  ['Savings', 'savings'],
];

// A small fixed rotation, not tied to any one category — stored on the row at
// creation time (not derived from the label) so a rename never changes the color.
const INCOME_CATEGORY_PALETTE = ['var(--inccat-1)', 'var(--inccat-2)', 'var(--inccat-3)', 'var(--inccat-4)', 'var(--inccat-5)', 'var(--inccat-6)'];
const DEFAULT_INCOME_CATEGORIES = ['Primary job', 'Side hustle', 'Gift', 'Reimbursement', 'Other'];

function seedDefaultIncomeCategories(db) {
  const stmt = db.prepare('INSERT INTO income_categories (label, color, sort_order) VALUES (?, ?, ?)');
  DEFAULT_INCOME_CATEGORIES.forEach((label, i) => {
    stmt.run([label, INCOME_CATEGORY_PALETTE[i % INCOME_CATEGORY_PALETTE.length], i]);
  });
  stmt.free();
}

export async function createDatabase() {
  const sql = await loadSql();
  const db = new sql.Database();
  db.run(SCHEMA);
  const stmt = db.prepare('INSERT INTO categories (label, type, sort_order) VALUES (?, ?, ?)');
  DEFAULT_CATEGORIES.forEach(([label, type], i) => {
    stmt.run([label, type, i]);
  });
  stmt.free();
  seedDefaultIncomeCategories(db);
  return db;
}

export async function openDatabase(bytes) {
  const sql = await loadSql();
  const db = new sql.Database(bytes);
  migrate(db);
  return db;
}

export function exportDatabase(db) {
  return db.export();
}

// Runs a SELECT and returns an array of plain objects (sql.js's raw exec()
// returns column/value arrays, which is awkward for callers to consume).
export function query(db, sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) rows.push(stmt.getAsObject());
  stmt.free();
  return rows;
}

// Runs an INSERT/UPDATE/DELETE. Returns the last insert row id (useful for INSERTs).
export function run(db, sql, params = []) {
  db.run(sql, params);
  return db.exec('SELECT last_insert_rowid() AS id')[0]?.values[0]?.[0] ?? null;
}
