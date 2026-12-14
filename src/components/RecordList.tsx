import {useState, type ReactNode} from 'react'
import {Button} from './ui/button'
import {Input} from './ui/input'

interface Props<T> {
  rows:T[]
  label:string
  name:(row:T)=>string
  status:(row:T)=>string
  children:(visible:T[])=>ReactNode
}

export function RecordList<T>({rows,label,name,status,children}:Props<T>) {
  const [text,setText]=useState('')
  const [filter,setFilter]=useState('')
  const [order,setOrder]=useState('')
  const [page,setPage]=useState(0)
  const results=rows.filter(row=>(!filter || status(row)===filter) &&
    name(row).toLowerCase().includes(text.trim().toLowerCase()))
  if(order) results.sort((a,b)=>name(a).localeCompare(name(b),undefined,{numeric:true})*(order==='asc'?1:-1))
  const pages=Math.ceil(results.length/10)
  const current=Math.max(0,Math.min(page,pages-1))
  return <div className="min-w-0 space-y-2">
    <div className="flex flex-wrap items-center gap-2" onChange={()=>setPage(0)}>
      <Input type="search" className="min-w-0 flex-1 basis-40" aria-label={'Search '+label}
        placeholder={'Search '+label} value={text} onChange={event=>setText(event.target.value)}/>
      <select className="min-h-11 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer" aria-label={label+' status'} value={filter} onChange={event=>setFilter(event.target.value)}>
        <option value="">All statuses</option>
        {[...new Set(rows.map(status))].map(value=><option key={value} value={value}>{value==='sent'?'Logged':value}</option>)}
      </select>
      <select className="min-h-11 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer" aria-label={'Sort '+label} value={order} onChange={event=>setOrder(event.target.value)}>
        <option value="">Default order</option><option value="asc">A–Z</option><option value="desc">Z–A</option>
      </select>
      {(text || order || filter) && <Button size="sm" variant="ghost" onClick={()=>{setText('');setFilter('');setOrder('');setPage(0)}}>Reset</Button>}
    </div>
    <p role="status" className="text-sm text-muted-foreground">{results.length ? results.length+' of '+rows.length+' '+label : 'No matches. Reset the filters to see all records.'}</p>
    {results.length>0 && children(results.slice(current*10,current*10+10))}
    {pages>1 && <div className="flex flex-wrap items-center justify-end gap-2 text-sm">
      <Button size="sm" variant="outline" disabled={!current} onClick={()=>setPage(current-1)}>Previous</Button>
      {current+1} / {pages}
      <Button size="sm" variant="outline" disabled={current===pages-1} onClick={()=>setPage(current+1)}>Next</Button>
    </div>}
  </div>
}
