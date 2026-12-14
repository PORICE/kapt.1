import {useMemo,useState} from 'react'
import { DropdownMenu as Menu } from 'radix-ui'
import { ArrowDownUp, Armchair, Building2, Check, Ellipsis, ListFilter, Plane, Search, Ticket, Truck } from 'lucide-react'
import {format} from 'date-fns'
import {type ColumnDef, type SortingState, flexRender, getCoreRowModel, getFilteredRowModel, getSortedRowModel, useReactTable} from '@tanstack/react-table'
import {toast} from 'sonner'

const records = [
  {id:'KP-0824',name:'Stand furniture',amount:1820,status:'Completed',date:'2026-12-14T15:45:00',icon:Armchair},
  {id:'KP-0823',name:'Team accommodation',amount:3250,status:'Pending',date:'2026-12-13T11:30:00',icon:Building2},
  {id:'KP-0822',name:'Flight reservations',amount:2460,status:'Completed',date:'2026-12-12T12:15:00',icon:Plane},
  {id:'KP-0821',name:'Exhibition freight',amount:950,status:'In progress',date:'2026-12-11T09:30:00',icon:Truck},
  {id:'KP-0820',name:'Visitor passes',amount:540,status:'Completed',date:'2026-12-10T11:10:00',icon:Ticket},
]
type Entry=typeof records[number]
const filters=['All','Completed','Pending','In progress']
const columns:ColumnDef<Entry>[]=[
  {id:'select',header:({table})=><input type="checkbox" aria-label="Select all visible orders" checked={table.getIsAllRowsSelected()} onChange={table.getToggleAllRowsSelectedHandler()}/>,
    cell:({row})=><input type="checkbox" aria-label={'Select '+row.original.name} checked={row.getIsSelected()} onChange={row.getToggleSelectedHandler()}/>},
  {accessorKey:'id',header:'Order ID'},
  {accessorKey:'name',header:'Activity',cell:({row})=>{
    const Icon=row.original.icon
    return <span className="inline-flex items-center gap-2"><Icon size={16}/>{row.original.name}</span>
  }},
  {accessorKey:'amount',header:'Amount',cell:({row})=>'$'+row.original.amount.toLocaleString('en-US')},
  {accessorKey:'status',header:'Status',filterFn:'equalsString',cell:({row})=><span className="status" data-status={row.original.status}>{row.original.status}</span>},
  {accessorKey:'date',header:'Date',cell:({row})=>format(new Date(row.original.date),'dd MMM, yyyy hh:mm a')},
  {id:'actions',cell:({row})=><Menu.Root>
    <Menu.Trigger className="icon" aria-label={'Options for '+row.original.name}><Ellipsis/></Menu.Trigger>
    <Menu.Portal><Menu.Content className="warm-menu" align="end">
      <Menu.Item onSelect={()=>row.toggleSelected()}>{row.getIsSelected()?'Deselect':'Select'} order</Menu.Item>
      <Menu.Item onSelect={async()=>{
        try{await navigator.clipboard.writeText(row.original.id);toast.success('Order ID copied')}
        catch{toast(row.original.id)}
      }}>Copy order ID</Menu.Item>
    </Menu.Content></Menu.Portal>
  </Menu.Root>}
]
export function Activity(){
  const [search,setSearch]=useState('')
  const [status,setStatus]=useState('All')
  const [sorting,setSorting]=useState<SortingState>([])
  const columnFilters=useMemo(()=>status==='All'?[]:[{id:'status',value:status}],[status])
  const table=useReactTable({
    columns,data:records,getRowId:r=>r.id,
    initialState:{rowSelection:{'KP-0821':true}},
    state:{globalFilter:search,sorting,columnFilters},
    onSortingChange:setSorting,getCoreRowModel:getCoreRowModel(),getFilteredRowModel:getFilteredRowModel(),getSortedRowModel:getSortedRowModel()
  })
  return <article id="activity" className="paper activity">
    <div className="row tools">
      <h2>Recent activity</h2>
      <label className="search"><Search/><input id="order-search" aria-label="Search activity" type="search" placeholder="Search" value={search} onChange={e=>setSearch(e.target.value)}/></label>
      <Menu.Root>
        <Menu.Trigger className="outline-pill">{status==='All'?'Filter':status}<ListFilter/></Menu.Trigger>
        <Menu.Portal><Menu.Content align="end" className="warm-menu">{filters.map(s=><Menu.Item key={s} onSelect={()=>setStatus(s)}>{s}{status===s&&<Check size={16}/>}</Menu.Item>)}</Menu.Content></Menu.Portal>
      </Menu.Root>
    </div>
    <div className="scroll" tabIndex={0} aria-label="Scrollable order history">
      <table aria-label="Exhibition activity">
        <thead>{table.getHeaderGroups().map(g=><tr key={g.id}>{g.headers.map(h=>{
          const column=h.column
          const content=flexRender(column.columnDef.header,h.getContext())
          return <th key={h.id} aria-sort={column.getIsSorted()==='asc'?'ascending':column.getIsSorted()==='desc'?'descending':undefined}>
            {column.getCanSort()?<button onClick={column.getToggleSortingHandler()}>{content}<ArrowDownUp size={12}/></button>:content}
          </th>
        })}</tr>)}</thead>
        <tbody>{table.getRowModel().rows.map(r=><tr key={r.id} aria-selected={r.getIsSelected()}>{r.getVisibleCells().map(cell=><td key={cell.id}>{flexRender(cell.column.columnDef.cell,cell.getContext())}</td>)}</tr>)}</tbody>
      </table>
    </div>
    {!table.getRowModel().rows.length&&<div className="blank"><Search/>No matching orders<button className="pill" onClick={()=>{setSearch('');setStatus('All')}}>Clear filters</button></div>}
  </article>
}
