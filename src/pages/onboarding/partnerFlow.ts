import categories from '../../../care/partnerCategories.json'
import {validate} from './flow'
export const labels:Record<string,string>=categories
export const steps=[
 ['Your next opportunity starts here.','Connect with exhibitors, showcase your expertise and manage exhibition projects.'],
 ['Tell us about you.','Your verified email is linked to this account.'],
 ['Let’s introduce your business.','Preview your company profile. This information stays private during setup.'],
 ['What do you do best?','Choose all the services your business provides.'],
 ['Tell us how you work.','Describe the work you can deliver and where you operate.'],
 ['Let your work speak for itself.','Add up to four examples. The first image is your cover.'],
 ['Build trust from the beginning.','Verification is separate from workspace creation.'],
 ['Find your next exhibition.','Save shows to your private shortlist. Interest does not create a project.'],
 ['Prepare your business for success.','Set your preferences. Payout details can wait until you need them.'],
 ['Your business is ready for its next chapter.','Check your details. No listing goes live and no project is created.']
] as const
export const initial={displayName:'',phone:'',position:'',photo:'',organisationName:'',country:'',city:'',website:'',logo:'',about:'',registration:'',
 coverage:'',scope:'',materials:'',technical:'',products:'',details:'',currency:'',billing:'',availability:'',
 categories:[] as string[],options:[] as string[],work:[] as {src:string;caption:string}[],evidence:[] as {name:string;src:string}[],interests:[] as string[],notices:[] as string[],done:[] as string[]}
export type Business=typeof initial
export type Context={known:Partial<Business>;saved?:{revision:number;form:Business};returning:boolean;locked:boolean;state:string;requirements:{name:string;reason:string}[];portfolioRequired:boolean;events:{id:string;name:string;venue:string;location:string;start:string;end:string;status:string}[]}
export type Props={d:Business;ctx:Context;set:(patch:Partial<Business>)=>void;index:number}
export const builds=(d:Business)=>d.categories.some(k=>['design','construction'].includes(k))
export const supplies=(d:Business)=>d.categories.some(k=>['furniture','equipment','av','electronics'].includes(k))
export const services=(d:Business)=>d.categories.filter(k=>!['design','construction','furniture','equipment','av','electronics'].includes(k))
export function problem(i:number,d:Business){
 if(i===1&&(validate('displayName',d.displayName)||!d.phone.trim()||validate('phone',d.phone)||!d.position.trim()))return 'Check your name, telephone number and position.'
 if(i===2&&([d.organisationName,d.city,d.country,d.about].some(v=>v.trim().length<2)||validate('website',d.website)))return 'Enter your company, city, country and a short description. Check any website address.'
 if(i===3&&!d.categories.length)return 'Choose at least one service.'
 if(i===4&&(d.coverage.trim().length<2||(builds(d)&&(!d.scope.trim()||!d.technical.trim()))||(supplies(d)&&!d.products.trim())||(services(d).length&&!d.details.trim())))return 'Add your service area and describe the services you selected.'
 return ''
}
export const optional=(i:number,c:Context)=>i===5?!c.portfolioRequired:i===7||i===8
export function resume(d:Business,c:Context){
 return steps.findIndex((_,i)=>i===9||(!optional(i,c)&&(!d.done.includes(String(i))||problem(i,d))))
}
