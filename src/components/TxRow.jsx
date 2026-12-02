import { ArrowUpIcon, ArrowDownIcon, SummaryIcon, TrashIcon } from './icons.jsx';
import { categoryColor, categoryColorBg } from './categoryColors.js';
import { fmtCents } from '../utils/format.js';

export default function TxRow({ tx, onDelete, onClick }) {
  const isExpense = tx.type === 'expense';
  const isInvestment = tx.type === 'investment';

  const stopThenDelete = (e) => {
    e.stopPropagation();
    onDelete(e);
  };

  if (isInvestment) {
    return (
      <div className={`txrow${onClick ? ' clickable' : ''}`} onClick={onClick}>
        <div className="swatch" style={{ background: 'var(--accent-purple-bg)' }}>
          <SummaryIcon stroke="var(--accent-purple)" />
        </div>
        <div className="mid">
          <div className="cat">
            {tx.ticker}
            {tx.investment_type && <span className="detail"> · {tx.investment_type}</span>}
          </div>
        </div>
        <div className="amt" style={{ color: 'var(--accent-purple)' }}>
          +{fmtCents(tx.amount)}
        </div>
        {onDelete && (
          <button className="del" onClick={stopThenDelete} aria-label="Delete entry" type="button">
            <TrashIcon />
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={`txrow${onClick ? ' clickable' : ''}`} onClick={onClick}>
      <div className="swatch" style={{ background: isExpense ? 'var(--accent-expense-bg)' : 'var(--accent-income-bg)' }}>
        {isExpense ? (
          <ArrowUpIcon stroke="var(--accent-expense)" />
        ) : (
          <ArrowDownIcon stroke="var(--accent-income)" />
        )}
      </div>
      <div className="mid">
        <div className="cat">
          {isExpense ? tx.category_label || 'Uncategorized' : tx.income_category_label || 'Uncategorized'}
          {isExpense && tx.merchant_name && <span className="detail"> · {tx.merchant_name}</span>}
          {isExpense && tx.period_name && <span className="detail"> · {tx.period_name}</span>}
          {!isExpense && tx.job_name && <span className="detail"> · {tx.job_name}</span>}
        </div>
        {isExpense && tx.necessary && (
          <span
            className="chip"
            style={{
              background: categoryColorBg(tx.category_label, tx.category_type),
              color: categoryColor(tx.category_label, tx.category_type),
            }}
          >
            {tx.necessary}
          </span>
        )}
      </div>
      <div className="amt" style={{ color: isExpense ? 'var(--accent-expense)' : 'var(--accent-income)' }}>
        {isExpense ? '-' : '+'}
        {fmtCents(tx.amount)}
      </div>
      {onDelete && (
        <button className="del" onClick={stopThenDelete} aria-label="Delete entry" type="button">
          <TrashIcon />
        </button>
      )}
    </div>
  );
}
