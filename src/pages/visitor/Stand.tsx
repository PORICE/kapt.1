import {SupportMenu} from '../../components/DashboardUtilities'
import { useEffect, useState } from 'react'
import {connectFirestoreEmulator,doc,getDoc,getFirestore} from 'firebase/firestore/lite'
import { ArrowLeft, MapPin, CalendarDays } from 'lucide-react'
import {app,databaseId} from '../../firebase/app'
import {PUBLIC_EXHIBITION_STATUSES} from '../../firebase/publicExhibitions'
import type { Exhibition} from '../../firebase/kaptService'
import type { BookingProfile } from '../../firebase/phase4Service'
import { getTenantProfile } from '../../tenant/tenantProfile'
import { formatDate } from '../../utils/format'
import Journey from './Journey'
import './visitor.css'

const db=getFirestore(app,databaseId)
if(import.meta.env.DEV&&app.options.projectId==='demo-kapt-local')connectFirestoreEmulator(db,'127.0.0.1',8188)
const query=new URLSearchParams(location.search)
const eventId=query.get('exhibition')||''
const workspace=query.get('ws')||''
const local=db.app.options.projectId==='demo-kapt-local'?'&salesLocal=visitor':''
export const directory='/?exhibition='+encodeURIComponent(eventId)+local
export type Context={event:Exhibition;profile:BookingProfile}
export default function Stand(){
  const [info,show]=useState<Context>()
  const [brand,brandPage]=useState<{logo?:string;description?:string}>({})
  const [failed,fail]=useState(false)
  const [attempt,retry]=useState(0)
  const tenant = getTenantProfile()
  useEffect(()=>{
    let active=true
    async function load(){
      fail(false)
      if(![eventId,workspace].every(x=>/^[\w-]{1,128}$/.test(x)))throw Error()
      const [a,b]=await Promise.all([getDoc(doc(db,'exhibitions',eventId)),getDoc(doc(db,'bookingProfiles',workspace))])
      const event=a.data() as Exhibition, profile=b.data() as BookingProfile
      if(event?.id!==eventId||!PUBLIC_EXHIBITION_STATUSES.includes(event.status)||profile?.workspaceId!==workspace||profile.exhibitionId!==eventId||(!profile.bookingEnabled&&!profile.qrEnabled)) throw Error()
      if(active) show({event,profile})
      const page=await getDoc(doc(db,'visitorPages',workspace)).catch(()=>null)
      if(active&&page?.exists())brandPage(page.data())
    }
    load().catch(()=>{if(active)fail(true)})
    return ()=>{active=false}
  },[attempt])
  return <main className="visit">
    <header><a href={directory}><ArrowLeft size={17}/> Exhibition directory</a>{tenant.logoUrl?<img src={tenant.logoUrl} alt={tenant.name} style={{height:'28px',width:'auto',objectFit:'contain'}}/>:<b>{tenant.wordmark}</b>}<SupportMenu role="visitor"/></header>
    {!info ? <section className="v-card" role="status">{failed?<><h1>We couldn’t open this stand.</h1>{local && eventId==='sales-preview-expo' && workspace!=='visitor-preview'
      ? <><p>This test stand may have expired or be unpublished.</p><p><a className="underline" href={directory+'&ws=visitor-preview&stand=A14&mode=qr'}>Open sample stand A14</a></p></>
      : <p>Check the link or find the exhibitor in the directory.</p>}<button onClick={()=>retry(n=>n+1)}>Try again</button></>:'Opening the stand…'}</section>:
    <div className="v-layout">
      <aside className="v-card">
        <div className="v-banner"><span className="v-mark" aria-hidden>{brand.logo?<img className="size-full rounded-2xl object-contain" alt="" src={brand.logo}/>:info.profile.companyName.slice(0,1).toUpperCase()}</span></div>
        <div className="v-info">
          <small>Exhibitor</small><h2>{info.profile.companyName}</h2>
          <p>{info.profile.tagline||'Welcome to our stand.'}</p>
          {brand.description && <p>{brand.description}</p>}
          <div className="v-line"><MapPin/>{info.profile.meetingLocation}{!info.profile.meetingLocation.includes(info.profile.standNumber) && ' · Stand '+info.profile.standNumber}</div>
          <div className="v-line"><CalendarDays/><span>{info.event.name}<br/>{formatDate(info.event.startDate)} – {formatDate(info.event.endDate)}</span></div>
          {info.profile.brochure?.startsWith('https://') && <a href={info.profile.brochure} target="_blank" rel="noopener noreferrer">View exhibitor brochure ↗</a>}
        </div>
      </aside>
      <Journey {...info} directory={directory} book={query.get('mode')==='book'}/>
    </div>}
  </main>
}
