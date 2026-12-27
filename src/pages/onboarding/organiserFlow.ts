import {useSetupDraft} from './useSetupDraft'
import {normaliseUrl} from '../../utils/format'
import {validate,type Draft} from './flow'

export const steps=[
 ['start','Exceptional exhibitions start here.','Create your organisation and plan your first exhibition. Your progress is saved privately.'],
 ['contact','Tell us about you.','Use the details of the person authorised to manage this organisation.'],
 ['organisation','Introduce your organisation.','Verification happens separately. Supporting information stays private.'],
 ['event','Every great exhibition begins with an idea.','Start a private draft or open a show you already manage.'],
 ['scale','How big is your exhibition?','Estimates only. These numbers don’t create records or reserve licences.'],
 ['timeline','Give your exhibition a timeline.','Use local venue times. Dates and deadlines stay in your plan.'],
 ['branding','Make this exhibition yours.','Preview your event identity. Nothing goes live here.'],
 ['invite','Bring your exhibitors together.','Prepare your guest list. Confirm invitations separately after setup.'],
 ['ecosystem','Build your exhibition ecosystem.','Choose the services you need. Partners still require approval.'],
 ['news','Keep everyone connected.','Choose your audience and preview your first announcement.'],
 ['billing','Prepare your exhibition for launch.','Review licence costs. No invoice, charge or activation occurs during setup.'],
 ['review','Your exhibition is taking shape.','Review the plan. Creating a workspace won’t publish the show or send invitations.']
] as const
export type Step=typeof steps[number][0]
export const optional=(i:number)=>i>=4&&i<=9
export const initial={displayName:'',phone:'',position:'',relationship:'',organisationName:'',country:'',website:'',address:'',registration:'',about:'',existing:'',name:'',industry:'',description:'',startDate:'',endDate:'',venue:'',city:'',location:'',officialWebsite:'',exhibitors:'',visitors:'',halls:'',countries:'',format:'',installation:'',opening:'',closing:'',dismantling:'',exhibitorDeadline:'',contractorDeadline:'',color:'#2455EE',welcome:'',subject:'',contacts:'',access:'Invited email only',invitation:'',participation:'By invitation',accreditation:'',announcement:'',photo:'',logo:'',mark:'',cover:'',services:[] as string[],audiences:[] as string[],done:[] as string[]}
export type Plan=typeof initial
export type Context={known:Partial<Plan>;saved?:{revision:number;form:Plan};events:(Partial<Plan>&{existing:string;status:string})[];locked:boolean;returning:boolean}
export type Props={d:Plan;set:(patch:Partial<Plan>)=>void;ctx:Context}
export const rows=(text:string)=>text.trim().split(/\r?\n/).filter(Boolean).map(line=>line.split(/[,\t]/).map(v=>v.trim()))
export function problem(step:Step,d:Plan){
 const short=(s:string)=>s.trim().length<2
 if(step==='contact'&&(short(d.displayName)||!d.position.trim()||!d.relationship||!d.phone.trim()||validate('phone',d.phone)))return 'Enter your name, phone number, job title and authority.'
 if(step==='organisation'&&(short(d.organisationName)||short(d.country)||validate('website',d.website)))return 'Check the organisation name, country and website.'
 if(step==='event'){
   if(d.name.trim().length<3||[d.venue,d.industry,d.city,d.location].some(short)||!d.startDate||!d.endDate||validate('website',d.officialWebsite))return 'Enter the exhibition name, category, dates and venue details. Check the website if provided.'
   if(d.startDate>d.endDate)return 'The closing date must be on or after opening day.'
 }
 if(step==='scale'&&([d.exhibitors,d.halls,d.countries,d.visitors].some(v=>v&&!/^[1-9]\d*$/.test(v))||Number(d.exhibitors)>50000))return 'Use positive whole numbers and a maximum of 50,000 exhibitors.'
 if(step==='timeline'&&((d.installation&&d.installation.slice(0,10)>d.startDate)||(d.dismantling&&d.dismantling.slice(0,10)<d.endDate)||(d.opening&&d.closing&&d.opening>=d.closing)||[d.contractorDeadline,d.exhibitorDeadline].some(v=>v>d.endDate)))return 'Check installation, opening hours, deadlines and dismantling against the show dates.'
 if(step==='invite'){
   const list=rows(d.contacts)
   if(list.length>25||list.some(([company,name,email,stand,...rest])=>!company||company.length>120||!name||name.length>80||!email||email.length>120||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)||stand?.length>32||rest.length)||new Set(list.map(r=>r[2].toLowerCase())).size!==list.length)return 'Use up to 25 unique rows, each with company, name, email and optional stand.'
 }
 return ''
}
export function usePlan(seed?:Draft){
 return useSetupDraft<Plan,Context>('organiserSetup',initial,form=>
   steps.findIndex(([id],i)=>!optional(i)&&(!form.done.includes(id)||!!problem(id,form)||id==='review')),seed)
}
export const cleanUrl=(s:string)=>normaliseUrl(s)||''
