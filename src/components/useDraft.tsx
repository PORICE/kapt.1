import {useEffect,useState} from 'react'
import {Button} from './ui/button'

function read<T extends object>(key:string):{values:Partial<T>;savedAt:number} {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(key) || '{}')
    if (parsed && typeof parsed==='object' && !Array.isArray(parsed)) {
      if (parsed.version===2 && typeof parsed.savedAt==='number' && parsed.values) return parsed
      return {values:parsed,savedAt:0}
    }
  } catch { /* Storage can be unavailable in private windows. */ }
  return {values:{},savedAt:0}
}

// Save synchronously so a route change in the same tick cannot lose an edit.
export function useDraft<T extends object>(scope:string, defaults:T) {
  const key='kapt.draft.9.'+scope
  const [state,setState]=useState(()=>({key,...read<T>(key),failed:false}))
  const {values,savedAt}=state.key===key ? state : read<T>(key)
  const failed=state.key===key && state.failed
  useEffect(()=>{
    if(!failed) return
    function warn(event:BeforeUnloadEvent){event.preventDefault();event.returnValue=true}
    function guard(event:MouseEvent){
      if(!(event.target instanceof Element) || !event.target.closest('nav button, aside button, a[href], [data-dashboard-header] button')) return
      if(!window.confirm('This draft could not be saved. Leave and risk losing your changes?')){
        event.preventDefault()
        event.stopPropagation()
      }
    }
    window.addEventListener('beforeunload',warn)
    document.addEventListener('click',guard,true)
    return ()=>{
      window.removeEventListener('beforeunload',warn)
      document.removeEventListener('click',guard,true)
    }
  },[failed])
  function save(next:Partial<T>) {
    let error=false
    const now=Date.now()
    try {
      if(Object.keys(next).length) sessionStorage.setItem(key,JSON.stringify({version:2,values:next,savedAt:now}))
      else sessionStorage.removeItem(key)
    } catch {error=true}
    setState({key,values:next,failed:error,savedAt:error?savedAt:now})
  }
  function field<K extends keyof T>(name:K):[T[K],(value:T[K])=>void] {
    return [values[name] ?? defaults[name], value=>{
      const next={...values}
      if(value===defaults[name]) delete next[name]
      else next[name]=value
      save(next)
    }]
  }
  function clear(name?:keyof T) {
    if(name===undefined) return save({})
    const next={...values}
    delete next[name]
    save(next)
  }
  function notice(name?:keyof T,after?:()=>void) {
    if(!failed && (name===undefined ? !Object.keys(values).length : !(name in values))) return null
    return <div className="col-span-full flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      <span role="status">{failed?'Could not save. Copy your changes before leaving.':'Draft saved in this tab'}</span>
      {!failed && savedAt>0 && <time dateTime={new Date(savedAt).toISOString()}>{new Date(savedAt).toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'})}</time>}
      <Button data-discard-draft="" type="button" variant="link" size="sm" onClick={()=>{clear(name);after?.()}}>Discard draft</Button>
    </div>
  }
  return {clear,field,notice}
}
