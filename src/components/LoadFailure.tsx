import {usePendingSync} from './pendingSync'
import {useEffect,useState} from 'react'
import {Button} from './ui/button'

type Connection = EventTarget & { effectiveType?: string; rtt?: number }

export function ConnectionNotice() {
  const pending=usePendingSync()
  const connection=(navigator as Navigator & {connection?:Connection}).connection
  function status(){
    if(!navigator.onLine) return 'Offline. Reconnect before submitting changes.'
    if(connection && (['slow-2g','2g'].includes(connection.effectiveType ?? '') || (connection.rtt ?? 0)>1500))
      return 'Slow connection. Updates may take longer than usual.'
    return ''
  }
  const [message,setMessage]=useState(status)
  useEffect(()=>{
    const refresh=()=>setMessage(status())
    window.addEventListener('online',refresh)
    window.addEventListener('offline',refresh)
    connection?.addEventListener('change',refresh)
    return ()=>{
      window.removeEventListener('online',refresh)
      window.removeEventListener('offline',refresh)
      connection?.removeEventListener('change',refresh)
    }
  },[connection])
  const notice=pending ? (navigator.onLine ? 'Syncing changes…' : 'Offline. Changes queued for sync.')+' Keep this tab open until syncing finishes.' : message
  return notice ? <p role="status" className="mb-4 rounded-xl bg-warning-soft p-4 text-sm text-foreground">{notice}</p> : null
}

export function LoadFailure({operation,error,retry}:{operation:string;error:string;retry:()=>void | Promise<void>}) {
  const [reference]=useState(()=>crypto.randomUUID().slice(0,8).toUpperCase())
  const [busy,setBusy]=useState(false)
  const denied=/permission|denied|unauthor/i.test(error)
  const network=/offline|network|connect|unavailable/i.test(error)
  useEffect(()=>{
    console.error('KAPT load failure', {reference,operation,category:denied?'access':network?'connection':'other'})
  },[reference,operation,denied,network])
  const message = denied ? 'Check your workspace access or contact support.'
    : network ? 'Check your connection, then retry.' : 'Retry or contact support if the problem continues.'
  return <div data-load-failure="" role="alert" className="my-4 rounded-xl border border-border bg-card p-4 text-sm">
    <strong>Could not load {operation}</strong>
    <p className="my-2">{message} Drafts saved in this tab are kept when you retry.</p>
    <div className="flex flex-wrap items-center gap-4">
      <Button variant="outline" disabled={busy} onClick={async()=>{
        setBusy(true)
        try {await retry()} finally {setBusy(false)}
      }}>{busy?'Retrying…':'Retry'}</Button>
      <span className="text-muted-foreground">Reference {reference}</span>
    </div>
  </div>
}
