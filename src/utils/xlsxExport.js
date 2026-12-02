const MONEY_FMT = '$#,##0.00;[Red]-$#,##0.00';
const PERCENT_FMT = '0%';
const HEADER_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF6F7F2' } };
const MONTH_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1B1D16' } };
const CAT_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF6F7F2' } };
const THIN_BORDER = { style: 'thin', color: { argb: 'FFDADDD1' } };

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_FULL_NAMES = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];

function ymOf(date) {
  return date.slice(0, 7);
}

// Every calendar month touched by [start, end] — a report spanning part of
// August through part of November gets 4 columns, not a fractional count.
function monthsInRange(start, end) {
  const months = [];
  let [y, m] = start.slice(0, 7).split('-').map(Number);
  const [endY, endM] = end.slice(0, 7).split('-').map(Number);
  while (y < endY || (y === endY && m <= endM)) {
    months.push(`${y}-${String(m).padStart(2, '0')}`);
    m += 1;
    if (m > 12) { m = 1; y += 1; }
  }
  return months;
}

function monthShortLabel(ym) {
  const [y, m] = ym.split('-');
  return `${MONTH_NAMES[Number(m) - 1]} ${y}`;
}

function monthFullLabel(ym) {
  const [y, m] = ym.split('-');
  return `${MONTH_FULL_NAMES[Number(m) - 1]} ${y}`;
}

function fmtDate(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  return `${MONTH_NAMES[m - 1]} ${d}, ${y}`;
}

function fmtPeriodRange(start, end) {
  return `${fmtDate(start)} – ${fmtDate(end)}`;
}

function headerRow(sheet, labels) {
  const row = sheet.addRow(labels);
  row.eachCell((cell) => {
    cell.font = { bold: true, size: 10, color: { argb: 'FF6B7060' } };
    cell.fill = HEADER_FILL;
    cell.border = { bottom: THIN_BORDER };
  });
  return row;
}

function moneyCell(row, col, value) {
  const cell = row.getCell(col);
  cell.value = value;
  cell.numFmt = MONEY_FMT;
  return cell;
}

function pctCell(row, col, pct) {
  const cell = row.getCell(col);
  cell.value = pct / 100;
  cell.numFmt = PERCENT_FMT;
}

// Shared by "Spending by category" and "Income by category" — one column per
// calendar month plus an avg/month and a % of the whole range's total, built
// straight from the raw entries so it can't disagree with the month columns.
function buildCategoryMonthSheet(wb, { name, headerLabel, rows, months, entries, categoryKey, totalAll, emptyMessage }) {
  const sheet = wb.addWorksheet(name);
  sheet.columns = [{ width: 22 }, ...months.map(() => ({ width: 12 })), { width: 14 }, { width: 12 }];
  headerRow(sheet, [headerLabel, ...months.map(monthShortLabel), 'Avg / month', '% of total']);

  const monthGrand = Object.fromEntries(months.map((m) => [m, 0]));
  rows.forEach((r) => {
    const perMonth = Object.fromEntries(months.map((m) => [m, 0]));
    entries.filter((e) => categoryKey(e) === r.label).forEach((e) => { perMonth[ymOf(e.date)] += e.amount; });
    const rowTotal = months.reduce((s, m) => s + perMonth[m], 0);
    const row = sheet.addRow([r.label]);
    months.forEach((m, i) => { moneyCell(row, 2 + i, perMonth[m]); monthGrand[m] += perMonth[m]; });
    moneyCell(row, 2 + months.length, rowTotal / months.length);
    pctCell(row, 3 + months.length, totalAll > 0 ? (rowTotal / totalAll) * 100 : 0);
  });
  if (rows.length === 0) sheet.addRow([emptyMessage]);

  const totalRow = sheet.addRow(['Total']);
  totalRow.font = { bold: true };
  months.forEach((m, i) => moneyCell(totalRow, 2 + i, monthGrand[m]));
  moneyCell(totalRow, 2 + months.length, totalAll / months.length);
  pctCell(totalRow, 3 + months.length, 100);
  totalRow.eachCell((cell) => { cell.border = { top: THIN_BORDER }; });
  return sheet;
}

// Lists every entry of one kind for the month (grouped by category, sorted by
// detail then date — no subtotal breaking up the list), then a "<label>
// summary" block of per-category subtotals at the bottom, closing with the
// type's total. Returns the signed total (negative for expenses) so the
// caller can fold it into the month's net. Writes nothing for a month with
// no entries of this kind.
function typeBlock(sheet, { label, entries, categoryKey, detailKey, purchaseTypeOf, sign }) {
  if (entries.length === 0) return 0;

  const typeRow = sheet.addRow([label]);
  sheet.mergeCells(typeRow.number, 1, typeRow.number, 4);
  typeRow.getCell(1).font = { bold: true, italic: true, color: { argb: 'FF6B7060' } };

  const byCat = {};
  entries.forEach((e) => { const k = categoryKey(e); (byCat[k] = byCat[k] || []).push(e); });
  const cats = Object.keys(byCat).sort();
  cats.forEach((cat) => {
    byCat[cat]
      .slice()
      .sort((a, b) => detailKey(a).localeCompare(detailKey(b)) || a.date.localeCompare(b.date))
      .forEach((e) => {
        const row = sheet.addRow([e.date, cat, detailKey(e), purchaseTypeOf(e)]);
        moneyCell(row, 5, sign * e.amount);
      });
  });

  const summaryHead = sheet.addRow([label + ' summary']);
  sheet.mergeCells(summaryHead.number, 1, summaryHead.number, 4);
  summaryHead.getCell(1).font = { bold: true, italic: true, color: { argb: 'FF6B7060' } };
  let grand = 0;
  cats.forEach((cat) => {
    const catTotal = byCat[cat].reduce((s, e) => s + e.amount, 0);
    grand += catTotal;
    const row = sheet.addRow([null, cat]);
    row.font = { bold: true };
    row.getCell(2).fill = CAT_FILL;
    moneyCell(row, 5, sign * catTotal);
    row.getCell(5).fill = CAT_FILL;
  });
  const totalRow = sheet.addRow([label + ' total']);
  sheet.mergeCells(totalRow.number, 1, totalRow.number, 4);
  totalRow.getCell(1).font = { bold: true };
  moneyCell(totalRow, 5, sign * grand).font = { bold: true };
  totalRow.eachCell((cell) => { cell.border = { top: THIN_BORDER }; });
  return sign * grand;
}

// `report` is the plain-number shape from buildSummaryReport(); this is the
// only place that turns it into formatted cells — the in-app preview formats
// the same numbers its own way, so the two can't drift out of sync on the math.
export async function downloadSummaryXlsx(report, { rangeLabel }) {
  // Loaded on demand — exceljs is the single largest dependency in the app,
  // and most sessions never click Download, so it shouldn't cost everyone
  // a slower first load just to be available if they do.
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Personal Finance Tracker';
  wb.created = new Date();

  // ───────────────────────── Overview ─────────────────────────
  const ov = wb.addWorksheet('Overview');
  ov.columns = [{ width: 16 }, { width: 16 }, { width: 16 }, { width: 16 }];
  const titleRow = ov.addRow([`Spending summary — ${rangeLabel}`]);
  ov.mergeCells(titleRow.number, 1, titleRow.number, 4);
  titleRow.getCell(1).font = { bold: true, size: 14 };
  titleRow.height = 24;
  ov.addRow([]);
  headerRow(ov, ['Metric', 'Spending', 'Income', 'Net']);
  [
    ['Total', report.totalSpending, report.totalIncome, report.net],
    ['Avg / day', report.totalSpending / report.days, report.totalIncome / report.days, report.net / report.days],
    ['Avg / week', report.totalSpending / report.weeks, report.totalIncome / report.weeks, report.net / report.weeks],
    ['Avg / month', report.totalSpending / report.months, report.totalIncome / report.months, report.net / report.months],
  ].forEach(([label, spend, income, net]) => {
    const row = ov.addRow([label]);
    moneyCell(row, 2, spend);
    moneyCell(row, 3, income);
    moneyCell(row, 4, net);
  });

  // ──────────────── Spending by category / Income by category ────────────
  const months = monthsInRange(report.start, report.end);
  const expenseEntries = report.entries.filter((e) => e.type === 'expense');
  const incomeEntries = report.entries.filter((e) => e.type === 'income');
  const investEntries = report.entries.filter((e) => e.type === 'investment');

  buildCategoryMonthSheet(wb, {
    name: 'Spending by category',
    headerLabel: 'Category',
    rows: report.categoryRows,
    months,
    entries: expenseEntries,
    categoryKey: (e) => e.category_label || 'Uncategorized',
    totalAll: report.totalSpending,
    emptyMessage: 'No expenses in this range.',
  });

  buildCategoryMonthSheet(wb, {
    name: 'Income by category',
    headerLabel: 'Category',
    rows: report.incomeRows,
    months,
    entries: incomeEntries,
    categoryKey: (e) => e.income_category_label || 'Uncategorized',
    totalAll: report.totalIncome,
    emptyMessage: 'No income in this range.',
  });

  // ───────────────────────── Exceptional periods ─────────────────────────
  // Only built when a period actually overlaps this report's range — most
  // reports have none, and an empty sheet would just be noise.
  if (report.periods.length > 0) {
    const pSheet = wb.addWorksheet('Exceptional periods');
    pSheet.columns = [{ width: 24 }, { width: 14 }, { width: 14 }];
    report.periods.forEach((p) => {
      const titleRow = pSheet.addRow([`${p.name} — ${fmtPeriodRange(p.startDate, p.endDate)}`]);
      pSheet.mergeCells(titleRow.number, 1, titleRow.number, 3);
      titleRow.getCell(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
      titleRow.getCell(1).fill = MONTH_FILL;
      titleRow.height = 20;

      const overBy = Math.max(0, p.total - p.budget);
      [['Total spent', p.total], ['Budget', p.budget], ['Over by', overBy]].forEach(([label, value]) => {
        const row = pSheet.addRow([label]);
        row.getCell(1).font = { italic: true, color: { argb: 'FF6B7060' } };
        const cell = moneyCell(row, 2, value);
        if (label === 'Over by' && value > 0) cell.font = { color: { argb: 'FFA32D2D' } };
      });
      pSheet.addRow([]);

      headerRow(pSheet, ['Category', 'Total', 'Hit regular budget']);
      p.byCategory.forEach((c) => {
        const row = pSheet.addRow([c.label]);
        moneyCell(row, 2, c.total);
        if (c.overflow > 0) moneyCell(row, 3, c.overflow).font = { color: { argb: 'FFA32D2D' } };
      });
      const totalRow = pSheet.addRow(['Total']);
      totalRow.font = { bold: true };
      moneyCell(totalRow, 2, p.total);
      if (p.overflowTotal > 0) moneyCell(totalRow, 3, p.overflowTotal).font = { bold: true, color: { argb: 'FFA32D2D' } };
      totalRow.eachCell((cell) => { cell.border = { top: THIN_BORDER }; });
      if (p.overflowTotal > 0) {
        const note = pSheet.addRow(['"Hit regular budget" is only the part of the overage that counted against a category’s normal budget.']);
        pSheet.mergeCells(note.number, 1, note.number, 3);
        note.getCell(1).font = { italic: true, size: 9, color: { argb: 'FF8C9180' } };
      }
      pSheet.addRow([]);
    });
  }

  // ───────────────────────── Daily entries ─────────────────────────
  // Flat columns throughout — Category is data on every row, not a banner —
  // and each month's raw entries list runs straight through, with a summary
  // block of category subtotals at the bottom rather than interleaved.
  const dSheet = wb.addWorksheet('Daily entries');
  dSheet.columns = [{ width: 12 }, { width: 20 }, { width: 26 }, { width: 14 }, { width: 14 }];
  headerRow(dSheet, ['Date', 'Category', 'Detail', 'Purchase type', 'Amount']);

  if (report.entries.length === 0) {
    dSheet.addRow(['No entries in this range.']);
  } else {
    months.forEach((m) => {
      const monthExpenses = expenseEntries.filter((e) => ymOf(e.date) === m);
      const monthIncome = incomeEntries.filter((e) => ymOf(e.date) === m);
      const monthInvest = investEntries.filter((e) => ymOf(e.date) === m);
      if (monthExpenses.length === 0 && monthIncome.length === 0 && monthInvest.length === 0) return;

      const monthRow = dSheet.addRow([monthFullLabel(m)]);
      dSheet.mergeCells(monthRow.number, 1, monthRow.number, 5);
      monthRow.getCell(1).font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
      monthRow.getCell(1).fill = MONTH_FILL;
      monthRow.height = 20;

      const expNet = typeBlock(dSheet, {
        label: 'Expenses',
        entries: monthExpenses,
        categoryKey: (e) => e.category_label || 'Uncategorized',
        detailKey: (e) => [e.merchant_name, e.period_name].filter(Boolean).join(' · '),
        purchaseTypeOf: (e) => (e.necessary === 'necessary' ? 'Necessary' : e.necessary === 'discretionary' ? 'Discretionary' : ''),
        sign: -1,
      });
      const incNet = typeBlock(dSheet, {
        label: 'Income',
        entries: monthIncome,
        categoryKey: (e) => e.income_category_label || 'Uncategorized',
        detailKey: (e) => e.job_name || '',
        purchaseTypeOf: () => '',
        sign: 1,
      });
      typeBlock(dSheet, {
        label: 'Investments',
        entries: monthInvest,
        categoryKey: (e) => e.investment_type || 'Uncategorized',
        detailKey: (e) => [e.ticker, e.note].filter(Boolean).join(' · '),
        purchaseTypeOf: () => '',
        sign: 1,
      });

      const netRow = dSheet.addRow([monthShortLabel(m) + ' net']);
      dSheet.mergeCells(netRow.number, 1, netRow.number, 4);
      netRow.getCell(1).font = { bold: true };
      const monthNet = incNet + expNet;
      moneyCell(netRow, 5, monthNet).font = { bold: true, color: { argb: monthNet >= 0 ? 'FF3B6D11' : 'FFA32D2D' } };
      dSheet.addRow([]);
    });
  }

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `spending-summary_${report.start}_to_${report.end}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Revoking right after click() can race the browser's actual file write on
  // Safari/iOS, cutting the download off mid-stream and leaving a truncated
  // .xlsx that Excel reports as needing repair — give it a beat first.
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
