import { build } from 'esbuild'
import { readFileSync } from 'node:fs'
// Compile the app in memory with local data only. Never load auth or a Firebase project.
const auth = `
const role = location.pathname.slice(1)
const state = {
  user:{uid:'sample',emailVerified:true,displayName:'Test operator',email:'test@example.invalid'},
  profile:{role,organisationName:'KAPT sample',displayName:'Test operator',verificationStatus:'verified'},
  isSuperAdmin:role === 'super_admin', demoRole:role, effectiveRole:role, authReady:true
}
if(role==='onboarding')Object.assign(state,{profile:null,demoRole:'default',effectiveRole:'visitor'})
if(role==='public')Object.assign(state,{user:null,profile:null,demoRole:'default',effectiveRole:'visitor'})
import {useState} from 'react'
export const useAuth=()=>{
  const [demoRole,setDemoRole]=useState(state.demoRole)
  return {...state,demoRole,setDemoRole,effectiveRole:demoRole==='default'?state.effectiveRole:demoRole}
}
export const AuthProvider=({children})=>children
`
const store = `
const exhibition = {id:'e',name:'Design preview',organiserUid:'sample',organiserName:'Exhibition team',city:'Nairobi',country:'Kenya',venue:'Sample venue',industry:'Design',startDate:'2030-05-01',endDate:'2030-05-03',status:'Published',primaryColor:'#111315',expectedExhibitors:50}
const workspace = {id:'w',exhibitionId:'e',exhibitionName:exhibition.name,ownerUid:'sample',organiserUid:'sample',companyName:'Example Ltd',standNumber:'A4',licenceStatus:'active',readinessPercent:40}
const partner = {id:'p',rating:4.5,ownerUid:'sample',companyName:'Example partner',serviceLocations:'Nairobi',verified:true,capabilities:'Design',portfolioHighlight:'Exhibitions'}
const records = {exhibitions:[exhibition],workspaces:[workspace],partners:[partner]}
const snapshot = path => {
  const docs = (records[path] || []).map(row=>({id:row.id,data:()=>row,exists:()=>true}))
  return {metadata:{fromCache:false},docs, size:docs.length,empty:!docs.length,forEach:fn=>docs.forEach(fn),exists:()=>!!docs.length,data:()=>docs[0]?.data()}
}
const getDoc=async path=>snapshot(path).docs[0] || {exists:()=>false,data:()=>undefined}
module.exports = new Proxy({
  query:path=>path,collection:(_,path)=>path,doc:(_,path)=>path,
  getDoc,getDocFromServer:async path=>{if(path==="onboardingDrafts")throw {code:"permission-denied"};return getDoc(path)},getDocs:async path=>snapshot(path),
  serverTimestamp:()=>0,runTransaction:async(_,fn)=>fn({get:getDoc,set:()=>{}}),
  where:()=>{},and:()=>{},or:()=>{},orderBy:()=>{},limit:()=>{},onSnapshot:(path,options,callback)=>{
    const fn=typeof options==='function'?options:callback
    fn(snapshot(path))
    return ()=>{}
  }
},{get(target,name){return name in target ? target[name] : (...args)=>{throw Error('Unexpected store call '+String(name))}}})
`
export function workspaceBundle(seed='', plugins=[]) {
return build({
  stdin:{contents:"globalThis.__kaptGlob=()=>({});import App from './src/App';import {createRoot} from 'react-dom/client';createRoot(document.getElementById('root')).render(<App/>)",loader:'tsx',resolveDir:process.cwd()},
  loader:{'.jpg':'dataurl','.png':'dataurl','.webp':'dataurl'},jsx:'automatic',bundle:true,write:false,define:{'process.env.NODE_ENV':'"production"','import.meta.env.DEV':'false','import.meta.glob':'globalThis.__kaptGlob'},
  plugins:[{name:'local-only',setup(b){
    b.onLoad({filter:/\.css$/},({path})=>({contents:'document.head.appendChild(document.createElement("style")).textContent='+JSON.stringify(readFileSync(path,'utf8'))}))
    b.onResolve({filter:/^firebase\/firestore$/},()=>({path:'store',namespace:'sample'}))
    b.onLoad({filter:/.*/,namespace:'sample'},()=>({contents:store+seed}))
    b.onLoad({filter:/firebase[\\/]config\.ts$/},()=>({contents:"export const db={}, auth={}, OperationType={}, handleFirestoreError=err=>{throw err}"}))
    // This bundle uses synthetic users and no Firebase. Real approval is tested in staff-access.mjs.
    b.onLoad({filter:/StaffAccess\.tsx$/},()=>({contents:"export default function Staff({children}){return children}; export const ApprovalQueue=()=>null"}))
    b.onLoad({filter:/authContext\.tsx$/},()=>({contents:auth}))
  }},...plugins]
})
}
