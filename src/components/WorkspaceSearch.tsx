import { Switch } from '@/components/ui/switch'
import {GlassSearch} from '../../vendor/liquid-glass/glass-search'
import {useGlass} from '@/design-system/Glass'
import React, {useRef, useEffect, useState, useCallback, useMemo} from 'react'
import {Search, Command as CommandIcon, Clock, ArrowUpRight, Trash2} from 'lucide-react'
import {Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandShortcut} from './ui/command'
import {Dialog,DialogContent,DialogTitle,DialogDescription} from './ui/dialog'
import {Button} from './ui/button'
import { exportViewAsCsv, exportViewAsJson, exportViewAsPdf, getCurrentViewExport } from '../utils/viewExport'

type Choice = {label:string; run:()=>void}
type NavItem = {label:string; active?:boolean; onClick:()=>void}
type RecentEntry = { kind: 'search' | 'item'; label: string; timestamp: number }

const MAX_RECENT_ENTRIES = 6
const sources = new Set<()=>Choice[]>()
const createFieldSelector = 'input,textarea,select'

function readRecentEntries(key: string): RecentEntry[] {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(
        (item): item is RecentEntry =>
          Boolean(item) &&
          (item.kind === 'search' || item.kind === 'item') &&
          typeof item.label === 'string' &&
          item.label.trim().length > 0 &&
          typeof item.timestamp === 'number'
      )
      .slice(0, MAX_RECENT_ENTRIES)
  } catch {
    return []
  }
}

function writeRecentEntries(key: string, entries: RecentEntry[]) {
  try {
    localStorage.setItem(key, JSON.stringify(entries.slice(0, MAX_RECENT_ENTRIES)))
  } catch {
    /* ignore storage errors */
  }
}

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

export function WorkspaceSearch({
  items,
  help,
  expanded,
  storageKey = 'default',
}:{
  expanded?:boolean;
  storageKey?:string;
  items:NavItem[];
  help?:()=>void;
}) {
  const glass = useGlass()
  const [open,setOpen]=useState(false)
  const [guide,setGuide]=useState(false)
  const [searchQuery,setSearchQuery]=useState('')
  const recentStorageKey = `kapt.recentSearches.${storageKey}`
  const [recentEntries,setRecentEntries]=useState<RecentEntry[]>(()=>readRecentEntries(recentStorageKey))
  const [shortcuts,setShortcuts]=useState(()=>{
    try {return localStorage.getItem('kapt.shortcuts')!=='off'} catch {return true}
  })

  useEffect(() => {
    setRecentEntries(readRecentEntries(recentStorageKey))
  }, [recentStorageKey])

  const handleOpenChange = useCallback((nextOpen: boolean) => {
    setOpen(nextOpen)
    if (!nextOpen) {
      setSearchQuery('')
    } else {
      setRecentEntries(readRecentEntries(recentStorageKey))
    }
  }, [recentStorageKey])

  const recordRecent = useCallback((entriesToAdd: Array<Omit<RecentEntry, 'timestamp'>>) => {
    const now = Date.now()
    setRecentEntries((prev) => {
      let next = [...prev]
      for (const entry of entriesToAdd) {
        const cleanLabel = entry.label.trim()
        if (!cleanLabel) continue
        next = next.filter((existing) => !(existing.kind === entry.kind && existing.label === cleanLabel))
        next.unshift({ kind: entry.kind, label: cleanLabel, timestamp: now })
      }
      const sliced = next.slice(0, MAX_RECENT_ENTRIES)
      writeRecentEntries(recentStorageKey, sliced)
      return sliced
    })
  }, [recentStorageKey])

  const clearRecent = useCallback(() => {
    setRecentEntries([])
    try {
      localStorage.removeItem(recentStorageKey)
    } catch {
      /* ignore */
    }
  }, [recentStorageKey])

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
        handleOpenChange(!open)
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
      if(letter==='/'){event.preventDefault();handleOpenChange(true)}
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
  },[open,shortcuts,jumps,handleOpenChange])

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
        ...(currentExport.jsonRecords && currentExport.jsonRecords.length > 0
          ? [
              {
                label: 'Export current view as JSON',
                run: () => {
                  const payload = getCurrentViewExport();
                  if (payload) exportViewAsJson(payload);
                },
              },
            ]
          : []),
        {
          label: 'Export current view as PDF report',
          run: () => {
            const payload = getCurrentViewExport();
            if (payload) exportViewAsPdf(payload);
          },
        },
      ]
    : []

  const allChoicesByLabel = useMemo(() => {
    const map = new Map<string, Choice>()
    for (const item of items) map.set(item.label, { label: item.label, run: item.onClick })
    map.set('Keyboard shortcuts', { label: 'Keyboard shortcuts', run: () => setGuide(true) })
    if (help) map.set('Help & Support', { label: 'Help & Support', run: help })
    for (const act of exportActions) map.set(act.label, act)
    for (const opt of options) map.set(opt.label, opt)
    return map
  }, [items, help, exportActions, options])

  const visibleRecent = useMemo(
    () =>
      recentEntries.filter(
        (entry) => entry.kind === 'search' || allChoicesByLabel.has(entry.label)
      ),
    [recentEntries, allChoicesByLabel]
  )

  const runChoice = (choice: Choice) => {
    const toRecord: Array<Omit<RecentEntry, 'timestamp'>> = [{ kind: 'item', label: choice.label }]
    if (searchQuery.trim().length >= 2) {
      toRecord.push({ kind: 'search', label: searchQuery.trim() })
    }
    recordRecent(toRecord)
    handleOpenChange(false)
    requestAnimationFrame(choice.run)
  }

  const entry = ({label,run}:Choice,i:number)=>(
    <CommandItem key={label+i} value={label+' '+i} onSelect={()=>runChoice({label,run})}>
      <span className="min-w-0 flex-1 truncate">{label}</span>
    </CommandItem>
  )

  const showRecent = searchQuery.trim().length === 0 && visibleRecent.length > 0

  return <>
    {glass && !expanded && <div className="hidden xl:block">
      <GlassSearch label="Go to page" placeholder="Go to page" className="w-64" limit={5}
        layers={[{value:'pages',label:'Pages',icon:<Search/>,items:items.map(({label},index)=>({value:String(index),label}))}]}
        onAction={page=>{
          const selected = items[Number(page.value)]
          if (!selected) return
          recordRecent([{ kind: 'item', label: selected.label }])
          selected.onClick()
        }}/>
    </div>}
    <Button size={expanded ? "default" : "icon"} className={expanded ? "w-full justify-start gap-2 text-muted-foreground" : undefined} variant="ghost" aria-label="Search workspace" aria-keyshortcuts={shortcuts?'Control+k Meta+k /':'Control+k Meta+k'} onClick={()=>handleOpenChange(true)}>{glass && !expanded ? <><CommandIcon className="hidden xl:block" size={20}/><Search className="xl:hidden" size={20}/></> : <Search size={20}/>}{expanded && "Search workspace"}</Button>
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
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent data-instant="" className="p-0 overflow-hidden">
        <DialogTitle className="sr-only">Search workspace</DialogTitle>
        <DialogDescription className="sr-only">Find dashboard pages, recent searches, quick tab jumps and loaded records</DialogDescription>
        <Command>
          <CommandInput
            value={searchQuery}
            onValueChange={setSearchQuery}
            placeholder="Search pages, actions and records…"
            aria-label="Search workspace"
          />
          {jumps.length > 0 && (
            <div className="border-b border-border/60 px-2 py-2">
              <div className="mb-1 flex items-center justify-between gap-2 px-1">
                <span className="text-xs font-medium text-muted-foreground">One-click tab jumps</span>
                <span className="text-xs text-muted-foreground">Press G + key</span>
              </div>
              <div className="flex flex-wrap gap-1">
                {jumps.map((tab) => (
                  <button
                    key={tab.label}
                    type="button"
                    onClick={() => runChoice({ label: tab.label, run: tab.onClick })}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      tab.active
                        ? 'border-foreground bg-foreground text-background'
                        : 'border-border bg-card text-foreground hover:bg-secondary'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <kbd className={`font-mono text-xs ${tab.active ? 'opacity-80' : 'text-muted-foreground'}`}>
                      {tab.letter.toUpperCase()}
                    </kbd>
                  </button>
                ))}
              </div>
            </div>
          )}
          <CommandList>
            <CommandEmpty>No matches in this workspace.</CommandEmpty>
            {showRecent && (
              <CommandGroup heading="Recent">
                {visibleRecent.map((recentItem, idx) => {
                  if (recentItem.kind === 'search') {
                    return (
                      <CommandItem
                        key={`recent-search-${recentItem.label}-${idx}`}
                        value={`recent search ${recentItem.label} ${idx}`}
                        onSelect={() => setSearchQuery(recentItem.label)}
                      >
                        <Clock className="size-4 text-muted-foreground" aria-hidden="true" />
                        <span className="min-w-0 flex-1 truncate">Search “{recentItem.label}”</span>
                        <CommandShortcut>Replay</CommandShortcut>
                      </CommandItem>
                    )
                  }
                  const target = allChoicesByLabel.get(recentItem.label)
                  if (!target) return null
                  return (
                    <CommandItem
                      key={`recent-item-${recentItem.label}-${idx}`}
                      value={`recent item ${recentItem.label} ${idx}`}
                      onSelect={() => runChoice(target)}
                    >
                      <ArrowUpRight className="size-4 text-muted-foreground" aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate">{recentItem.label}</span>
                      <CommandShortcut>Open</CommandShortcut>
                    </CommandItem>
                  )
                })}
                <CommandItem value="clear recent history" onSelect={clearRecent}>
                  <Trash2 className="size-4 text-muted-foreground" aria-hidden="true" />
                  <span className="text-muted-foreground">Clear recent history</span>
                </CommandItem>
              </CommandGroup>
            )}
            <CommandGroup heading="Pages">
              {jumps.map(({label,onClick,letter},i)=>(
                <CommandItem key={label+i} value={label+' '+i} onSelect={()=>runChoice({label,run:onClick})}>
                  <span className="min-w-0 flex-1 truncate">{label}</span>
                  <CommandShortcut>G {letter.toUpperCase()}</CommandShortcut>
                </CommandItem>
              ))}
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
