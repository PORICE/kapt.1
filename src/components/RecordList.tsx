import { FilterToolbar } from '@/components/FilterToolbar'
import { StatusSummary } from '@/design-system/components/StatusSummary'
import {useRef, useState, type ReactNode} from 'react'
import {Button} from './ui/button'
import {Input} from './ui/input'

interface Props<T> {
  rows:T[]
  label:string
  preset:{label:string;status:string}
  name:(row:T)=>string
  status:(row:T)=>string
  statusLabel?:(row:T)=>string
  children:(visible:T[])=>ReactNode
}

export function RecordList<T>({rows,label,name,status,statusLabel,children,preset}:Props<T>) {
  const search = useRef<HTMLInputElement>(null)
  const [text,setText]=useState('')
  const [filter,setFilter]=useState('')
  const [order,setOrder]=useState('')
  const [page,setPage]=useState(0)
  const counts = new Map<string, {value:string; label:string; count:number}>()
  for (const row of rows) {
    const value = status(row)
    const existing = counts.get(value)
    if (existing) existing.count += 1
    else counts.set(value, {
      value,
      label: statusLabel?.(row) ?? value.charAt(0).toUpperCase() + value.slice(1),
      count: 1,
    })
  }
  const statuses = Array.from(counts.values())
  const results=rows.filter(row=>(!filter || status(row)===filter) &&
    name(row).toLowerCase().includes(text.trim().toLowerCase()))
  if(order) results.sort((a,b)=>name(a).localeCompare(name(b),undefined,{numeric:true})*(order==='asc'?1:-1))
  const [pageSize,setPageSize]=useState(25)
  const pages=Math.ceil(results.length/pageSize)
  const current=Math.max(0,Math.min(page,pages-1))
  const noMatches = rows.length > 0 && results.length === 0

  function clearFilters() {
    setText('')
    setFilter('')
    setPage(0)
    search.current?.focus()
  }

  return <div className="min-w-0 space-y-2">
    <StatusSummary total={rows.length} counts={statuses} label={label} selected={text ? 'search' : filter} onSelect={value => {
      setText('')
      setFilter(value)
      setPage(0)
    }} />
    <div className="flex flex-wrap items-center justify-start gap-2" onChange={()=>setPage(0)}>
      <FilterToolbar label="Filters"
        active={[filter && (counts.get(filter)?.label ?? preset.label), order && (order === 'asc' ? 'A–Z' : 'Z–A')]}
        searched={Boolean(text)} reset={noMatches ? undefined : () => { setOrder(''); clearFilters() }}
        primary={
          <Input ref={search} type="search" className="min-w-0 w-full" aria-label={'Search '+label}
            placeholder={'Search '+label} value={text} onChange={event=>{setText(event.target.value);setPage(0)}}/>
        }>
        <Button size="sm" variant={filter===preset.status && order==='asc' && !text ? 'default':'outline'}
          aria-pressed={filter===preset.status && order==='asc' && !text}
          onClick={()=>{
            const reset=filter===preset.status && order==='asc' && !text
            setPage(0)
            setText('')
            setFilter(reset?'':preset.status)
            setOrder(reset?'':'asc')
          }}>{preset.label}</Button>
        <select className="min-h-11 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer" aria-label={label+' status'} value={filter} onChange={event=>{setFilter(event.target.value);setPage(0)}}>
          <option value="">All statuses</option>
          {!counts.has(preset.status) && <option value={preset.status}>{preset.label}</option>}
          {statuses.map(item=><option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
        <select className="min-h-11 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer" aria-label={'Sort '+label} value={order} onChange={event=>{setOrder(event.target.value);setPage(0)}}>
          <option value="">Default order</option><option value="asc">A–Z</option><option value="desc">Z–A</option>
        </select>
      </FilterToolbar>
    </div>
    {noMatches ? (
      <div className="flex flex-wrap items-center gap-2 py-2">
        <p role="status" className="text-sm text-foreground">No matching {label}.</p>
        <Button size="sm" variant="outline" onClick={clearFilters}>Clear filters</Button>
      </div>
    ) : (
      <p role="status" className="text-sm text-muted-foreground">
        {rows.length ? results.length+' of '+rows.length+' '+label : 'No '+label+' yet.'}
      </p>
    )}
    {results.length>0 && children(results.slice(current*pageSize,(current+1)*pageSize))}
    {results.length>25 && <div className="flex flex-wrap items-center justify-end gap-2 text-sm">
      <label className="flex items-center gap-2">Rows per page
        <select value={pageSize} aria-label={label+' rows per page'}
          className="min-h-11 rounded-lg border border-border bg-card px-3"
          onChange={event=>{setPageSize(Number(event.target.value));setPage(0)}}>
          {[25,50,100].map(size=><option key={size}>{size}</option>)}
        </select>
      </label>
      <Button size="sm" variant="outline" disabled={!current} onClick={()=>setPage(current-1)}>Previous</Button>
      {current+1} / {pages}
      <Button size="sm" variant="outline" disabled={current===pages-1} onClick={()=>setPage(current+1)}>Next</Button>
    </div>}
  </div>
}
