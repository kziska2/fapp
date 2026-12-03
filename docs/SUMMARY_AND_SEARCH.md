# Summary tab & search

What the Summary tab shows at a glance, and how search works — both the quick single-box
version and the advanced multi-filter version. This builds on the existing Summary screen
in the prototype (spending by week/month/year, by category, necessary vs. discretionary —
see `docs/ROADMAP.md`) by adding four at-a-glance stats, a search bar, and an advanced
search with saved searches.

## Summary tab — at-a-glance stats

Four things you see the moment you open the tab, plus the search bar:

**Budget spent this month** — how much of your total monthly budget you've used so far,
shown as both a dollar amount and a percent (actual spending this month vs. the sum of
your budget lines).

**Earned** — a plain running total of your real, logged income so far this period. It's
not compared against a goal or a prior period — just the number itself, decoupled from the
Budget tab entirely (the Budget tab's income field is a separate, editable-downward-only
planning figure — see `docs/BUDGET.md`). Week/Month/Year switches which period it covers.

**Invested, against your savings goals** — a ring showing this period's total Investments
contributions against the **combined total of your three savings-category budgets**
(Retirement saving + Short term savings + Savings, set on the Budget tab) — the aggregate
"savings goal." All-time contributed shown as a plain number below the ring. This is a
running total of money in (cost basis), not current market value — the app doesn't track
prices or returns; that's out of scope, and you can check that elsewhere.

**Activity record** — everything logged for whatever period you're viewing (Week/Month/
Year, including past or future periods via the ‹ › navigation): expenses, paychecks, and
investment/retirement contributions together, newest first, in a scrollable list. This is a
running record of what happened in that period, not just a recent-few snapshot. Tap any
entry to edit it, the same as on Daily Log or the Investments tab.

**Tap a category** in the category ring grid to pop up every purchase in that category for
the period you're viewing — a quick drill-down without leaving Summary or rebuilding a
search. It reuses the same data already loaded for the ring, so its total always matches
what the ring shows. Tap an entry in the pop-up to edit it, same as anywhere else. A
purchase covered by an exceptional period's own budget (see below) doesn't count here,
same as it doesn't count on the ring — it's being tracked under the period instead.

**Exceptional periods** — any period (set up on the Budget tab) whose date range overlaps
the week/month/year you're viewing shows up as its own ring right alongside the category
rings, sized against its own budget rather than a derived monthly one. Tap it for a
breakdown by category — how much of the period's spending landed in each category, and how
much of any overage actually counted against that category's regular budget (a trip can run
over its own budget by more than what spills into your regular budgets — both numbers are
shown, never just one). Full accounting rule in `docs/BUDGET.md`.

**Search bar** — a single box for quick lookups, with an "Advanced" option next to it for
combining multiple filters at once (both described below).

## Simple search (one box)

Type a word or phrase and the app suggests matches as you type (autocomplete), drawn from
three things it keeps track of:

- **Vendors** you've spent money at (e.g. "Chipotle")
- **Categories** you've created (e.g. a category you named "chips")
- **Comment text** from notes you've left on past entries (e.g. a purchase noted "chip the
  dog treat")

So typing "chip" might suggest all three — Chipotle the vendor, chips the category, and the
one purchase with "chip the dog treat" in its note — and you pick which one you meant.

What you see next depends on what you picked:

- **A vendor** → total spent all-time, this year, and this month; the date of your last
  purchase there; and a scrollable list of every purchase at that vendor.
- **A category** → total spent this month and this year; that category's share of your
  budget and what percent of it you've spent; and a scrollable list of that year's
  purchases in the category.
- **A type — necessary or discretionary** → total spent this month and this year; what
  percent of your budget is discretionary and how much of that you've spent; and a
  scrollable list of that year's purchases of that type.
- **A comment term** → the (usually short) list of purchases whose note contains that
  term, plus the total spent across them.

## Advanced search (combine filters)

For when one word isn't enough — e.g. "Chipotle, but only the $50–80 purchases." Advanced
search lets you set several filters at once and only matches entries that satisfy all of
them:

- Date range
- Amount range
- Category
- Type (necessary/discretionary)
- Vendor
- A word or phrase in the comment

Any filter you leave blank is ignored — you don't have to fill in all six to search on
just two or three. Results show the matching entries plus a running total.

**Saved searches** — if you find yourself running the same combination often (e.g. "Eating
out, $50–80, this year"), you can save it with a name and re-run it later with one tap
instead of rebuilding it each time.

## Spending report

A separate, on-demand feature below search — "Generate summary" builds a full breakdown
for a time frame you pick (a preset range or a custom start/end date), shown right in the
app, with a "Download as spreadsheet" button to save it as a real `.xlsx` file.

**On screen**, the generated report shows:

- **Overview** — total spending, income, and net for the period, plus the same three
  broken out as an average per day, per week, and per month.
- **Spending by category** and **Income by category** — one row per category, each
  showing its average per month (and per week, per day) and its percent of the period's
  total. This is how "what did I spend on Fun, compared to my average" gets answered —
  the average is computed across the whole time frame you picked, not just one month of
  it, so a single high or low month shows clearly against the broader pattern.
- **A chart** comparing every spending and income category side by side.
- **Exceptional periods** — only shown when one overlaps the time frame you picked: each
  period's total vs. its budget, and a category breakdown showing how much of any overage
  actually counted against a regular budget (see `docs/BUDGET.md`).

**The downloaded spreadsheet** goes further, with up to five sheets:

1. **Overview** — the same totals-and-averages table shown on screen.
2. **Spending by category** — one column per calendar month the period touches (so a
   6-month report has 6 month columns), plus an all-months average and percent-of-total,
   and a Total row at the bottom. This is the side-by-side view requested directly: "I
   spent $400 on Fun in October, the average across the report period was $200" reads
   straight across one row.
3. **Income by category** — the same month-by-month layout, for income categories.
4. **Exceptional periods** — one block per overlapping period: total spent vs. budget, then
   a category table (total per category, and how much of each landed against a regular
   budget). Only appears at all when a period overlaps the report's time frame.
5. **Daily entries** — every logged entry in the period, grouped by month, then by
   expense/income/investment, then by category (so every Groceries purchase that month is
   together, every Trader Joe's purchase within Groceries next to each other). Each
   category's raw entries are listed first, then a summary block at the bottom of that
   month's section with one subtotal line per category and a total line — so you get the
   full list and the roll-up without them being interleaved. A purchase tagged to an
   exceptional period shows the period's name alongside its usual detail.

This is a snapshot for reading and sharing, not a second copy of your data — regenerating
it (or downloading again) always reflects whatever's currently logged.
