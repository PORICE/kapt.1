import {CheckCircle2, ChevronDown, ReceiptText} from 'lucide-react'
import {formatMoney,formatPercent} from '../utils/format'
import './exhibitor-budget.css'

interface Props {
  limit:number
  estimated:number
  committed:number
  paid:number
  categories:ReadonlyMap<string,number>
}

export function BudgetSummary({limit,estimated,committed,paid,categories}:Props) {
  const balance=Math.round((limit-committed)*100)/100
  const percent=limit>0?committed/limit*100:0
  const due=Math.round((committed-paid)*100)/100
  return <>
    <section aria-label="Budget summary" className="budget-totals">
      <div className="budget-balance">
        <div>
          <h2>{!limit?'Budget limit':balance<0?'Over budget':'Available budget'}</h2>
          <strong>{limit?formatMoney(Math.abs(balance)):'Not set'}</strong>
          <p>{limit?'of '+formatMoney(limit)+' planned':'Set a limit to track spending.'}</p>
        </div>
        {limit>0 && <div className="budget-ring">
          <svg aria-hidden="true" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="45" stroke="currentColor" opacity=".18"/>
            <circle cx="50" cy="50" r="45" stroke="var(--ds2-color-sunshine)" pathLength="100"
              strokeDasharray={Math.min(100,Math.max(0,percent))+' 100'} transform="rotate(-90 50 50)"/>
          </svg>
          <span>{percent>999?'999%+':formatPercent(Math.round(percent))}<small>committed</small></span>
        </div>}
      </div>
      <div className="budget-committed">
        <h2>Committed <ReceiptText size={19} aria-hidden/></h2>
        <strong>{formatMoney(committed)}</strong>
        <p>{formatMoney(estimated)} estimated</p>
      </div>
      <div>
        <h2>Paid to date <CheckCircle2 size={19} aria-hidden/></h2>
        <strong>{formatMoney(paid)}</strong>
        <p>{due>0?formatMoney(due)+' outstanding':due<0?'Paid above commitments':'No balance due'}</p>
      </div>
    </section>
    <details className="budget-categories">
      <summary>Committed by category <ChevronDown size={18} aria-hidden/></summary>
      <table>
        <thead><tr><th scope="col">Category</th><th scope="col">Committed</th><th scope="col">Share of budget</th></tr></thead>
        <tbody>{Array.from(categories,([name,value])=>
          <tr key={name}><th scope="row">{name}</th><td>{formatMoney(value)}</td>
            <td>{limit>0?<><meter aria-hidden="true" min={0} max={limit} value={Math.min(value,limit)}/>{formatPercent(Math.round(value/limit*100))}</>:'—'}</td>
          </tr>
        )}</tbody>
      </table>
    </details>
  </>
}
