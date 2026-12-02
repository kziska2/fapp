# Budget

The Budget tab is where you set the numbers everything else reads from — the spending
ring on Daily Log, the category rings and goal rings on Summary all pull from what's
entered here. Nothing on this tab tracks spending directly; it's the plan, not the log.

## Monthly income

Starts from **real income** — the total of the paychecks you've actually logged on Daily
Log this month so far. But if your paychecks don't land evenly through the month (say,
nothing at the start and a chunk on the last day), that running total can be a misleading
number to plan against early on — so you can set your own budget number instead, in either
direction.

To keep that freedom from being a blind spot, this tab also shows your **average income
over the previous 3 months** (not counting the current, still-in-progress one). If the
number you set is higher than that average, you'll see a warning — a nudge that you're
planning against more than you've typically brought in, not a hard limit. A link lets you
snap back to the real, live figure at any time.

### Calculating monthly income from a salary

If you'd rather work from an annual salary than guess a monthly number, "Calculate from
annual salary instead" opens a small calculator:

- **Annual gross income** — your salary before anything is taken out.
- **Filing status** — Single, Married Filing Jointly, Married Filing Separately, or Head
  of Household.
- **State** — used to estimate state income tax (nine states have none; you'll see $0).
- **Pre-tax deductions** *(optional)* — 401(k) contributions, health insurance, and the
  like, taken out before tax is calculated.

It shows its work — federal income tax, FICA (Social Security + Medicare), and state tax,
each subtracted step by step down to an estimated monthly take-home — then a button to use
that number as your monthly income above. This is a **planning estimate**, using the
standard deduction with no credits, itemization, or local/county taxes — not a substitute
for your actual paycheck or a tax filing. Your inputs are remembered so you don't have to
retype them next time; the tax figures themselves are for tax year 2026 (`docs/DATA_MODEL.md`
has the full sourcing note).

## Buffer

Shown at both the top and bottom of the screen: **income minus your necessary,
discretionary, and savings budgets combined.** This is what's left over once everything
else is accounted for. If it drops under $100, you'll see a warning — that's meant as an
early nudge that your budget is cutting it close against what you actually bring in, not a
hard limit.

There's no separate "earnings goal" — income and Buffer are the only figures this tab
deals with. (Summary's "Earned" stat is just your running real income total for the
period — it isn't compared against anything set here.)

## Categories

Every category has a **type**, which decides how it behaves elsewhere in the app:

- **Necessary** — needs. Logged as expenses on Daily Log.
- **Discretionary** — wants. Logged as expenses on Daily Log.
- **Savings** — money set aside, not spent. Tracked through the Investments tab instead
  of Daily Log (see below).

The app starts you off with a preset list — add your own, rename or retype any of them, or
**delete any category, preset or custom**, right from its row on this tab:

| Category | Type | Covers |
|---|---|---|
| Rent | Necessary | Rent or mortgage |
| Utilities | Necessary | Gas, electric, wifi, phone bill |
| Transportation | Necessary | Car insurance, gas, maintenance, train, bus |
| Groceries | Necessary | Food and household shopping |
| Eating out / order in | Discretionary | Restaurants, takeout, delivery |
| Health | Necessary | Insurance, gym membership, dental, medications, therapy |
| Dependents | Necessary | Pets, child care, family or anyone you support |
| Supplies | Necessary | Toilet paper, cleaning supplies, shampoo, haircuts, household items |
| Fun | Discretionary | Life-enriching spending — vacations, hobbies |
| Entertainment | Discretionary | Movies, streaming, show tickets, shopping |
| Debts | Necessary | Payments toward debt |
| Education | Necessary | Tuition, courses, books |
| Giving | Discretionary | Gifts and charity |
| Retirement saving | Savings | Retirement contributions |
| Short term savings | Savings | Near-term set-aside, e.g. an emergency fund |
| Savings | Savings | Set-aside for a big purchase — a house, a car |

**Debts** is a plain expense category for now — budget it and track spending against it
like any other necessary category. A dedicated debt payoff tab (balances, interest rates,
a payoff plan) is on the roadmap as later, separate work; this category is the intentional
hook it'll eventually connect to, not a stand-in for that whole feature now.

## Setting a budget per category

You describe a budget **by month** — that's the base unit. A week and a year are both
shown automatically from your monthly figure:

- **Week** ≈ month ÷ 4.3
- **Year** = month × 12

You don't enter these separately; they're derived so that switching the Week/Month/Year
view on Summary always adds up consistently.

### Savings categories work differently

For Retirement saving, Short term savings, and Savings, the monthly amounts you set here
are added together **into one combined goal** — there's no separate expense entry to log.
Progress is calculated from everything logged on the Investments tab, all positions
summed together, compared against that combined figure. There's no per-category
breakdown (a given contribution isn't tied to any one of the three) — see
`docs/DATA_MODEL.md`'s Investments section.

## Custom budget for an exceptional period

For something like a vacation, a big one-off project, or any other bounded stretch with its
own budget — set a **custom budget for a specific date range** on the Budget tab: a name
(e.g. "Thailand trip"), a start and end date (it doesn't have to line up with a calendar
week), and one total budget for that whole span.

You can have **more than one exceptional period** at a time, and **edit or delete** any of
them later. Each one shows an informational total in the Buffer box (top and bottom of the
screen) alongside income/necessary/discretionary/savings — that figure is for visibility
only, since what a period actually costs you is tracked through tagging real purchases to
it (below), not through the Buffer box.

### Tagging purchases to a period

Once a period exists, logging an expense on Daily Log (or editing one later) shows an extra
**Period** field — but only when it's relevant: it appears whenever the purchase's date
falls anywhere from **the day you created the period through its end date**, and stays
hidden the rest of the time so it never clutters ordinary logging. That window intentionally
starts at creation, not the period's start date, so a flight you buy weeks before a trip
begins is still taggable. Picking a period is optional and exclusive — a purchase goes to
**one** period or to your normal budget, never both, so a renovation happening during a
vacation can be tagged to whichever budget it actually belongs to.

A tagged purchase still has its own category (Eating out, Transportation, whatever it is) —
the period is a second, independent tag, not a replacement for the category. You can always
see which purchases are tagged to a period from the category drill-down, or from the period
itself: see `docs/SUMMARY_AND_SEARCH.md`.

### How the budget is covered — no double-counting

A tagged purchase counts against the period's own budget, not its category's — up to a
point. Purchases tagged to a period are covered **in the order you made them**: as long as
the period's running total hasn't reached its budget yet, that purchase is fully excluded
from its category's regular budget. The purchase that actually pushes the total past the
budget is still fully covered. Every purchase *after* that point counts fully against its
own category, exactly as if it had never been tagged at all — so if you keep spending on a
trip after its budget runs out, the overflow eats into your regular monthly budget, broken
down by whichever categories it actually landed in (Eating out, Transportation, etc.), not
as one lump sum.

This means a trip can run over its own budget (total spent vs. budget) by more than what
actually spills into your regular categories — the two numbers are related but not the
same, and both are shown separately wherever a period's breakdown appears, so neither one
is hidden.

If you **delete a period**, any purchases tagged to it just lose the tag and fall back to
counting against their category normally — the money was always real spending somewhere.

### Seeing what a period cost

Summary shows each period overlapping the current week/month/year as its own ring, sized
against its budget, right alongside the category rings — tap it to see the full category
breakdown (including how much of any overage actually hit a regular budget). The same
breakdown appears in the Summary tab's exported spreadsheet. Full detail in
`docs/SUMMARY_AND_SEARCH.md`.
