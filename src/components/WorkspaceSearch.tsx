import {useEffect, useState} from 'react'
import {Search} from 'lucide-react'
import {Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList} from './ui/command'
import {Dialog,DialogContent,DialogTitle,DialogDescription} from './ui/dialog'
import {Button} from './ui/button'

type Choice = {label:string; run:()=>void}
const sources = new Set<()=>Choice[]>()

// Only the mounted dashboard contributes records. Read on open rather than caching results.
export function useSearchSource(source:()=>Choice[]) {
  useEffect(()=>{sources.add(source); return ()=>{sources.delete(source)}},[source])
}

export function WorkspaceSearch({items,help,expanded}:{expanded?:boolean;items:{label:string;onClick:()=>void}[];help?:()=>void}) {
  const [open,setOpen]=useState(false)
  useEffect(()=>{
    function key(event:KeyboardEvent) {
      if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'&&!event.repeat) {
        event.preventDefault()
        if(!open && document.querySelector('[role=dialog][data-state=open],dialog[open]')) return
        setOpen(!open)
      }
    }
    document.addEventListener('keydown',key)
    return ()=>document.removeEventListener('keydown',key)
  },[open])
  const options = (open ? [...sources].flatMap(get=>get()) : [])
  const entry = ({label,run}:Choice,i:number)=><CommandItem key={label+i} value={label+' '+i} onSelect={()=>{
    setOpen(false)
    requestAnimationFrame(run)
  }}>{label}</CommandItem>
  return <>
    <Button size={expanded ? "default" : "icon"} className={expanded ? "w-full justify-start gap-2 text-muted-foreground" : undefined} variant="ghost" aria-label="Search workspace" aria-keyshortcuts="Control+k Meta+k" onClick={()=>setOpen(true)}><Search size={18}/>{expanded && "Search workspace"}</Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent data-instant="" className="p-0 overflow-hidden">
        <DialogTitle className="sr-only">Search workspace</DialogTitle>
        <DialogDescription className="sr-only">Find dashboard pages, actions and loaded records</DialogDescription>
        <Command>
          <CommandInput placeholder="Search pages, actions and records…" aria-label="Search workspace"/>
          <CommandList>
            <CommandEmpty>No matches in this workspace.</CommandEmpty>
            <CommandGroup heading="Pages">{items.map(({label,onClick},i)=>entry({label,run:onClick},i))}
              {help && entry({label:'Help & Support',run:help},items.length)}
            </CommandGroup>
            {options.length>0 && <CommandGroup heading="Actions and records">{options.map(entry)}</CommandGroup>}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  </>
}
