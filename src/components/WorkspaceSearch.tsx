import { Switch } from '@/components/ui/switch'
import {GlassSearch} from '../../vendor/liquid-glass/glass-search'
import {useGlass} from '@/design-system/Glass'
import React, {useRef, useEffect, useState} from 'react'
import {Search, Command as CommandIcon} from 'lucide-react'
import {Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList} from './ui/command'
import {Dialog,DialogContent,DialogTitle,DialogDescription} from './ui/dialog'
import {Button} from './ui/button'
import { exportViewAsCsv, exportViewAsPdf, getCurrentViewExport } from '../utils/viewExport'

type Choice = {label:string; run:()=>void}
const sources = new Set<()=>Choice[]>()
const createFieldSelector = 'input,textarea,select'

function findCreateControl(fieldsOnly = false) {
  const candidates = document.querySelectorAll<HTMLElement>('main [data-create]:not(:disabled):not([aria-expanded=true])')
  return Array.from(candidates).find(candidate =>
    (!fieldsOnly || candidate.matches(createFieldSelector)) &&
    !candidate.closest('[inert], [hidden], [aria-hidden=true], [aria-disabled=true]') &&
    !candidate.matches('[readonly]') &&
    candidate.checkVisibility({ visibilityProperty: true })
  )
}

// Only the mounted dashboard contributes records. Read on open rather than caching results.
export function useSearchSource(source:()=>Choice[]) {
  useEffect(()=>{sources.add(source); return ()=>{sources.delete(source)}},[source])
}

export function WorkspaceSearch({items,help,expanded}:{expanded?:boolean;items:{label:string;onClick:()=>void}[];help?:()=>void}) {
  const glass = useGlass()
  const [open,setOpen]=useState(false)
  const [guide,setGuide]=useState(false)
  const [shortcuts,setShortcuts]=useState(()=>{
    try {return localStorage.getItem('kapt.shortcuts')!=='off'} catch {return true}
  })
  const used=new Set<string>()
  const jumps=items.map(item=>{
    const letter=[...item.label.toLowerCase()+'abcdefghijklmnopqrstuvwxyz'].find(c=>/[a-z]/.test(c)&&!used.has(c))!
    used.add(letter)
    return {...item,letter}
  })
  const pending=useRef(0)
  useEffect(()=>{
    function key(event:KeyboardEvent) {
      if(event.defaultPrevented || event.isComposing || event.repeat || event.altKey) return
      const target=event.target as HTMLElement
      const mod=event.ctrlKey||event.metaKey
      const blocked=document.querySelector('[role=dialog][data-state=open],[role=alertdialog],[role=menu],[role=listbox],dialog[open]')
      if(mod && event.key.toLowerCase()==='k' && (open || !blocked)){
        event.preventDefault()
        setOpen(!open)
        return
      }
      if(mod || blocked || !shortcuts || target.closest('input,textarea,select,[contenteditable],[role=textbox],[role=combobox]')){
        pending.current=0
        return
      }
      const letter=event.key.toLowerCase()
      const jump=pending.current>performance.now() && jumps.find(item=>item.letter===letter)
      pending.current=0
      if(jump){
        event.preventDefault()
        const navButton=document.querySelector<HTMLButtonElement>('aside nav button[aria-label="'+CSS.escape(jump.label)+'"]')
        if(navButton) navButton.click()
        else jump.onClick()
        return
      }
      if(letter==='g'){pending.current=performance.now()+1200;return}
      if(letter==='/'){event.preventDefault();setOpen(true)}
      if(letter==='?'){event.preventDefault();setGuide(true)}
      if(letter==='n'){
        const control = findCreateControl()
        if(!control) return
        event.preventDefault()
        if(control.matches(createFieldSelector)){
          control.focus()
          return
        }
        const previousFocus = document.activeElement
        control.click()
        requestAnimationFrame(()=>{
          if(document.activeElement === previousFocus || document.activeElement === document.body){
            findCreateControl(true)?.focus()
          }
        })
      }
    }
    document.addEventListener('keydown',key)
    return ()=>document.removeEventListener('keydown',key)
  },[open,shortcuts,jumps])
  const options = (open ? [...sources].flatMap(get=>get()) : [])
  const groups=new Map<string,Choice[]>()
  for(const option of options){
    const key=option.label.includes(' · ')?option.label.split(' · ')[0]:'Actions'
    if(!groups.has(key)) groups.set(key,[])
    groups.get(key)!.push(option)
  }
  const currentExport = open ? getCurrentViewExport() : null
  const exportActions: Choice[] = currentExport
    ? [
        {
          label: 'Export current view as CSV',
          run: () => {
            const payload = getCurrentViewExport();
            if (payload) exportViewAsCsv(payload);
          },
        },
        {
          label: 'Export current view as PDF report',
          run: () => {
            const payload = getCurrentViewExport();
            if (payload) exportViewAsPdf(payload);
          },
        },
      ]
    : []
  const entry = ({label,run}:Choice,i:number)=><CommandItem key={label+i} value={label+' '+i} onSelect={()=>{
    setOpen(false)
    requestAnimationFrame(run)
  }}>{label}</CommandItem>
  return <>
    {glass && !expanded && <div className="hidden xl:block">
      <GlassSearch label="Go to page" placeholder="Go to page" className="w-64" limit={5}
        layers={[{value:'pages',label:'Pages',icon:<Search/>,items:items.map(({label},index)=>({value:String(index),label}))}]}
        onAction={page=>items[Number(page.value)]?.onClick()}/>
    </div>}
    <Button size={expanded ? "default" : "icon"} className={expanded ? "w-full justify-start gap-2 text-muted-foreground" : undefined} variant="ghost" aria-label="Search workspace" aria-keyshortcuts={shortcuts?'Control+k Meta+k /':'Control+k Meta+k'} onClick={()=>setOpen(true)}>{glass && !expanded ? <><CommandIcon className="hidden xl:block" size={20}/><Search className="xl:hidden" size={20}/></> : <Search size={20}/>}{expanded && "Search workspace"}</Button>
    <Dialog open={guide} onOpenChange={setGuide}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto">
        <DialogTitle>Keyboard shortcuts</DialogTitle>
        <DialogDescription>Single keys work outside text fields and dialogs.</DialogDescription>
        <dl className="grid grid-cols-[1fr_auto] gap-3 text-sm">
          <dt>Search workspace</dt><dd>/ or Ctrl / ⌘ K</dd>
          <dt>New item where available</dt><dd>N</dd>
          <dt>Show shortcuts</dt><dd>?</dd>
          {jumps.map(item=><React.Fragment key={item.letter}><dt>{item.label}</dt><dd>G then {item.letter.toUpperCase()}</dd></React.Fragment>)}
        </dl>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <Switch checked={shortcuts} onCheckedChange={enabled=>{
            setShortcuts(enabled)
            try {localStorage.setItem('kapt.shortcuts',enabled?'on':'off')} catch { /* Tab only */ }
          }}/> Enable single-key shortcuts
        </label>
      </DialogContent>
    </Dialog>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent data-instant="" className="p-0 overflow-hidden">
        <DialogTitle className="sr-only">Search workspace</DialogTitle>
        <DialogDescription className="sr-only">Find dashboard pages, actions and loaded records</DialogDescription>
        <Command>
          <CommandInput placeholder="Search pages, actions and records…" aria-label="Search workspace"/>
          <CommandList>
            <CommandEmpty>No matches in this workspace.</CommandEmpty>
            <CommandGroup heading="Pages">{items.map(({label,onClick},i)=>entry({label,run:onClick},i))}
              {entry({label:'Keyboard shortcuts',run:()=>setGuide(true)},items.length+1)}
              {help && entry({label:'Help & Support',run:help},items.length)}
            </CommandGroup>
            {exportActions.length > 0 && (
              <CommandGroup heading="Reports & Export">{exportActions.map((act, i) => entry(act, 1000 + i))}</CommandGroup>
            )}
            {Array.from(groups,([key,entries])=><CommandGroup key={key} heading={key}>{entries.map(entry)}</CommandGroup>)}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  </>
}
