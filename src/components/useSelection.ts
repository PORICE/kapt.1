import {useState,useEffect} from 'react'

export function useSelection(uid:string|undefined, param:string, ids:string[]) {
  const key = 'kapt.selection.'+uid+'.'+param
  const read = () => {
    const explicit = new URL(location.href).searchParams.get(param)
    try {return explicit || localStorage.getItem(key) || ''} catch {return explicit || ''}
  }
  const [choice,choose] = useState(read)
  const current = ids.includes(choice) ? choice : ids[0] || ''
  useEffect(()=>{
    if(!current || !uid) return
    try {localStorage.setItem(key,current)} catch { /* URL still preserves context */ }
    const url = new URL(location.href)
    url.searchParams.set(param,current)
    history.replaceState(history.state,'',url)
  },[key,uid,current])
  return [current,choose] as const
}
