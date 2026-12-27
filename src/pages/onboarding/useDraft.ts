import { useEffect, useRef, useState } from 'react'
import { doc, getDocFromServer, runTransaction, serverTimestamp } from 'firebase/firestore'
import { db } from '../../firebase/config'
import { readFields, type Draft } from './flow'

const deviceKey = (uid:string) => 'kapt.onboardingDraft.' + uid
export function clearDevice(uid:string) {
  try { localStorage.removeItem(deviceKey(uid)) } catch { /* Storage may be blocked. */ }
}
type Sync = 'Loading' | 'Saving' | 'Saved' | 'Offline' | 'Conflict' | 'Unavailable' | 'Session'
export function useDraft(uid:string, seed:Draft) {
  const [data,setData] = useState<Draft>()
  const [status,setStatus] = useState<Sync>('Loading')
  const [attempt,retry] = useState(0)
  const [sessionOnly,setSessionOnly] = useState(false)
  const revision = useRef(0)
  const saved = useRef('')
  const writing = useRef(false)
  const queue = useRef(Promise.resolve())
  const paused = useRef(false)
  const conflict = useRef(false)
  const initial = useRef(seed)

  useEffect(() => {
    let live = true
    const online = () => retry(n=>n+1)
    window.addEventListener('online',online)
    if (!data) {
      getDocFromServer(doc(db,'onboardingDrafts',uid)).then(snap=>{
        if (!live) return
        const remote = snap.data()
        revision.current = remote?.revision ?? 0
        let local
        try { local = JSON.parse(localStorage.getItem(deviceKey(uid)) || 'null') } catch { /* No device draft */ }
        const newer = local?.base === revision.current
        const source = (newer ? local : remote) ?? local ?? {}
        const merged = readFields({...source,
          selectedRole: source.selectedRole || initial.current.selectedRole,
          displayName: source.displayName || initial.current.displayName,
          country: source.country || initial.current.country,
          website: source.website || initial.current.website,
          phone: source.phone || initial.current.phone,
        })
        if (remote) saved.current = JSON.stringify(readFields(remote))
        setStatus('Saved')
        setData(merged)
      }).catch(e=>{
        if(!live)return
        // Older rules permit account registration but have no draft collection.
        // Keep this form in memory. Never replace an inaccessible server draft.
        if(e.code==='permission-denied'){
          setSessionOnly(true)
          setStatus('Session')
          setData(initial.current)
          return
        }
        console.warn('Draft load:',e.code)
        setStatus('Unavailable')
      })
    }
    return ()=>{ live=false;window.removeEventListener('online',online) }
  },[uid,attempt,!!data])

  useEffect(()=>{
    if (!data || sessionOnly || paused.current || conflict.current) return
    const value = JSON.stringify(data)
    if (!writing.current && value === saved.current) { setStatus('Saved'); clearDevice(uid); return }
    const cache = () => {
      try { localStorage.setItem(deviceKey(uid),JSON.stringify({...data,base:revision.current})) } catch { /* Server save remains available */ }
    }
    cache()
    setStatus('Saving')
    let current = true
    const timer = setTimeout(()=>{
      queue.current = queue.current.then(async()=>{
        if (!current || paused.current || conflict.current) return
        writing.current=true
        const ref = doc(db,'onboardingDrafts',uid)
        try {
          const next = await runTransaction(db,async tx=>{
            const snapshot = await tx.get(ref)
            if ((snapshot.data()?.revision ?? 0) !== revision.current) throw new Error('conflict')
            const n = revision.current+1
            tx.set(ref,{...data,revision:n,updatedAt:serverTimestamp()})
            return n
          })
          revision.current=next
          saved.current=value
          if(current){ clearDevice(uid);setStatus('Saved') }
        } catch(error) {
          conflict.current = error instanceof Error && error.message==='conflict'
          if(conflict.current) setStatus('Conflict')
          else if(current){cache();setStatus('Offline')}
        } finally { writing.current=false }
      })
    },400)
    return ()=>{current=false;clearTimeout(timer)}
  },[data,attempt,uid,sessionOnly])
  return {data,setData,status,retry:()=>retry(n=>n+1),paused,sessionOnly}
}
