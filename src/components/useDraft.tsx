import {useEffect,useState} from 'react'
import {Button} from './ui/button'

function read<T extends object>(key:string):Partial<T> {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(key) || '{}')
    return parsed && typeof parsed==='object' && !Array.isArray(parsed) ? parsed : {}
  } catch {return {}}
}

// Save synchronously so a route change in the same tick cannot lose an edit.
export function useDraft<T extends object>(scope:string, defaults:T) {
  const key='kapt.draft.9.'+scope
  const [state,setState]=useState(()=>({key,values:read<T>(key),failed:false}))
  const values=state.key===key ? state.values : read<T>(key)
  const failed=state.key===key && state.failed
  useEffect(()=>{
    if(!failed) return
    function warn(event:BeforeUnloadEvent){event.preventDefault();event.returnValue=true}
    window.addEventListener('beforeunload',warn)
    return ()=>window.removeEventListener('beforeunload',warn)
  },[failed])
  function save(next:Partial<T>) {
    let error=false
    try {
      if(Object.keys(next).length) sessionStorage.setItem(key,JSON.stringify(next))
      else sessionStorage.removeItem(key)
    } catch {error=true}
    setState({key,values:next,failed:error})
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
      <Button type="button" variant="link" size="sm" onClick={()=>{clear(name);after?.()}}>Discard draft</Button>
    </div>
  }
  return {clear,field,notice}
}
