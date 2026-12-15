import { Button } from '@/components/ui/button'
import { AlertCircle } from 'lucide-react'

type Count = { value: string; label: string; count: number }
type Props = {
  selected: string
  onSelect: (value: string) => void
  counts: Count[]
  total: number
  label: string
}

// Only actual stored states are actionable. A logged invitation is not proof of delivery.
const urgency = ['Overdue', 'Disputed', 'Pending verification', 'pending', 'Requested', 'Partially paid', 'Issued']
export function StatusSummary({counts, label, total, selected, onSelect}: Props) {
  const urgent = urgency.flatMap(value => counts.filter(c => c.count && c.value === value)).slice(0, 3)
  function control(c: Count) {
    const active = selected === c.value
    return (
      <Button key={c.value} size="sm" variant={active ? 'default' : 'secondary'}
        aria-pressed={active} onClick={() => onSelect(active ? '' : c.value)}>
        {urgent.includes(c) && <AlertCircle size={16} aria-hidden="true" />}
        {urgent.includes(c) && <span className="sr-only">Needs attention</span>}
        {c.label} <span className="tabular-nums">{c.count}</span>
      </Button>
    )
  }
  const remaining = counts.filter(item => !urgent.includes(item) && item.count > 0)
    .sort((a, b) => b.count - a.count)
  const summary = remaining.slice(0, 4 - urgent.length)
  if (!urgent.length && remaining.length < 2) return null
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={label + ' summary'}>
      {urgent.map(control)}
      {control({label: 'All', value: '', count: total})}
      {summary.map(control)}
    </div>
  )
}
