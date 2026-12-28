import './design-system-2.css'
import {useState,useEffect} from 'react'
import {Overview,Directory,Schedule,Insights} from './SystemExamples'
import {SlidersHorizontal} from 'lucide-react'
import {Decisions,useReview} from './DesignDecisions'
import {NavigationPreview,PreviewHeader,type PreviewRole} from './NavigationPreview'

const sources = Object.values(import.meta.glob<string>('../../newdesignsystem/*.webp',{eager:true,query:'?url',import:'default'}))
const titles = ['System overview','Profile, trends and agenda','Dashboard','Directory and filters','Devices and breakdowns','Calendar and details','Calendar and details · duplicate']
const pages=['Overview','Leads','Exclusives','Foundations','Forms','Tables','Feedback','Navigation','Motion','Directory','Schedule','Insights','References']
function currentPage(){
 if(location.hash.startsWith('#exclusives/'))return 'Exclusives'
 return [...pages,'Review'].find(p=>p.toLowerCase()===location.hash.slice(1))??'Overview'
}
function navigate(page:string){location.hash=page.toLowerCase()}
function References(){
 return <div className="gallery">{sources.map((src,i)=><a className="panel" href={src} key={i} target="_blank" rel="noreferrer"><img src={src} alt={titles[i]}/>{titles[i]} ↗</a>)}</div>
}
export default function DesignSystem2(){
 const [page,setPage]=useState(currentPage)
 useEffect(()=>{
  const sync=()=>setPage(currentPage())
  window.addEventListener('hashchange',sync)
  return ()=>window.removeEventListener('hashchange',sync)
 },[])
 const review=useReview()
 const [unread,setUnread]=useState(3)
 const [role,setRole]=useState<PreviewRole>('Super Admin')
 function previewRole(next:PreviewRole){
  setRole(next)
  if(page!=='Navigation')navigate('Navigation')
 }
 useEffect(()=>{document.title='KAPT · Design System 2 · '+page;window.scrollTo(0,0)},[page])
 return <div className="ds2"><main className="frame" tabIndex={-1}>
 <PreviewHeader role="Design System 2" active={page} choose={navigate}
 items={pages} previewRole={role} onRole={previewRole}
 unread={unread} read={()=>setUnread(0)}
 extras={<button className={'review-link '+(page==='Review'?'dark':'')} onClick={()=>navigate('Review')}><SlidersHorizontal size={17}/>Review {review.count}</button>}/>
 <h1>{page==='Overview'?'Welcome in, Ayesha':page==='Review'?'Design System 2 · Review':page}</h1>
 {page==='Navigation'&&<NavigationPreview previewRole={role} onRole={previewRole}/>}
 {page==='Overview'?<Overview go={navigate}/>:page==='Directory'?<Directory/>:page==='Schedule'?<Schedule/>:page==='Insights'?<Insights/>:page==='References'?<References/>:null}
 {page!=='References'&&<Decisions key={page} page={page} review={review}/>}
 <footer className="between"><span>Design System 2 · KAPT preview</span><button onClick={()=>window.scrollTo(0,0)}>Back to top ↑</button></footer>
 </main></div>
}
