import {useEffect} from 'react'
import {connectAuthEmulator, browserSessionPersistence, inMemoryPersistence, setPersistence, signInWithEmailAndPassword} from 'firebase/auth'
import {connectFirestoreEmulator} from 'firebase/firestore'
import {connectFunctionsEmulator, getFunctions, httpsCallable} from 'firebase/functions'
import {auth, db} from '../firebase/config'
import {comparisonStaff,localRole,salesRole} from '../localCare'
import {getTenantProfile} from '../tenant/tenantProfile'

async function previewSignIn(name:string){
  const params=new URLSearchParams(location.search)
  const email=name+'@care.example.invalid'
  const user=comparisonStaff===name && params.has('quickLogin') && auth.currentUser?.email===email
    ? auth.currentUser : (await signInWithEmailAndPassword(auth,email,'kapt-local-'+name)).user
  if(params.has('quickLogin') && ['admin','seller','lead','agent','manager'].includes(name)){
    const response=await fetch('/__kapt_preview_session',{method:'POST',headers:{Authorization:'Bearer '+await user.getIdToken()}})
    if(!response.ok)throw Error('Local session unavailable')
  }
  if(params.has('quickLogin')){
    params.delete('quickLogin')
    history.replaceState(null,'',location.pathname+'?'+params+location.hash)
  }
}

const wait=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms))

// The dev server starts the emulators when they are missing. Wait for them and
// the seed data so the preview does not fall back to the unavailable page.
async function waitForEmulators(timeout=120000){
  const copy=document.getElementById('launch-copy')
  const deadline=Date.now()+timeout
  let first=true
  while(Date.now()<deadline){
    let response:Response|null=null
    try{
      response=await fetch('/__kapt_preview_ready'+(first?'?start=1':''),{cache:'no-store'})
    }catch{/* The dev server may still be starting. */}
    first=false
    if(response?.ok){
      const status=await response.json()
      if(status.ready)return
      if(status.error)throw new Error(status.error)
    }
    if(copy)copy.textContent='Starting the local preview'
    await wait(1000)
  }
  throw new Error('Local preview did not start')
}

export async function start() {
  if ((!localRole && !salesRole) || auth.app.options.projectId !== 'demo-kapt-local') throw new Error('Invalid preview')
  connectAuthEmulator(auth,'http://127.0.0.1:9198',{disableWarnings:true})
  await waitForEmulators()
  connectFirestoreEmulator(db,'127.0.0.1',8188)
  const functions = getFunctions(auth.app)
  connectFunctionsEmulator(functions,'127.0.0.1',5101)
  await setPersistence(auth,salesRole==='buyer'||comparisonStaff?browserSessionPersistence:inMemoryPersistence)
  if(comparisonStaff)await auth.authStateReady()
  if(salesRole){
    if(salesRole==='visitor' && new URLSearchParams(location.search).has('ws'))return import('../pages/visitor/Stand')
    if(salesRole==='buyer'){
      const [,mode,id,token]=location.hash.split('/')
      if(mode==='activate'){
        const {data}=await httpsCallable<unknown,{email:string,password:string}>(functions,'directSales')({op:'previewLogin',id,token})
        await signInWithEmailAndPassword(auth,data.email,data.password)
      }
    }else if(salesRole!=='visitor')await previewSignIn(salesRole)
    return import('../App')
  }
  await previewSignIn(localRole!)

  return import('../App')
}

export function Offline(){
  useEffect(()=>{
    let stopped=false
    let timer:ReturnType<typeof setTimeout>
    const check=async()=>{
      try{
        const response=await fetch('/__kapt_preview_ready',{cache:'no-store'})
        if(!stopped && response.ok && (await response.json()).ready){location.reload();return}
      }catch{/* Keep retrying. */}
      if(!stopped)timer=setTimeout(check,3000)
    }
    timer=setTimeout(check,3000)
    return ()=>{stopped=true;clearTimeout(timer)}
  },[])
  return <main className="mx-auto max-w-xl space-y-4 p-8">
    <h1 className="text-2xl font-semibold">{salesRole?'Sales preview unavailable or link expired':'Local Customer Care is unavailable'}</h1>
    <p>The local preview could not start. Check the terminal running <code>npm run dev</code> for the emulator error. This page rechecks automatically and loads when the preview is ready.</p>
    <button className="rounded-full bg-primary px-4 py-2 text-primary-foreground" onClick={()=>location.reload()}>Retry</button>
    <a className="ml-4 underline" href="/">Back to {getTenantProfile().name}</a>
  </main>
}
