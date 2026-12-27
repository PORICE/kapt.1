import {useEffect,useState} from 'react'

const tips:Record<string,string>={
 'exhibitor/leads':'Test your stand QR code before printing it. Scan it on a phone and check the exhibition and stand number.',
 'exhibitor/team':'Check each teammate’s email and access before sending an invitation.',
 'organiser/invitations':'Check the active exhibition and stand numbers before sending invitations.',
 'organiser/announcements':'Check the audience before publishing an announcement.',
 'partner/profile':'Keep your service categories and portfolio current so exhibitors can see what you offer.',
 'partner/service_quotes':'Review the exhibition dates and quantities before replying to a request.'
}
export function WorkspaceTip({uid,section}:{uid:string;section:string}){
 const key='kapt.tip.'+uid+'.'+section
 const [visible,show]=useState(()=>{
   try{return !!tips[section]&&!!localStorage.getItem('kapt.firstWorkspace'+uid)&&!localStorage.getItem(key)}catch{return false}
 })
 useEffect(()=>{
   if(visible)try{localStorage.setItem(key,'seen')}catch{}
 },[visible,key])
 if(!visible)return null
 return <aside className="mb-4 flex items-center justify-between gap-4 rounded-xl bg-card px-4 py-2 text-sm">
   <p>{tips[section]}</p>
   <button className="min-h-11 shrink-0 font-medium underline" onClick={()=>{
     show(false)
   }}>Got it</button>
 </aside>
}
