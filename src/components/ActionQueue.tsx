import {Button} from './ui/button'
export function ActionQueue({items}:{items:[string,number,()=>void][]}) {
  const available = items.filter(([,n])=>n>0)
  return <section aria-label="Next actions" className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card p-4">
    <h2 className="mr-2 text-sm font-semibold">Next actions</h2>
    {available.length ? available.map(([label,n,go])=><Button key={label} size="sm" variant="outline" onClick={go}>
      <span className="tabular-nums font-semibold">{n}</span>{label}
    </Button>):<span className="text-sm text-muted-foreground">No pending items in this queue.</span>}
  </section>
}
