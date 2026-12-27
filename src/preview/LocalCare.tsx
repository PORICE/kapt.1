import {connectAuthEmulator, browserSessionPersistence, inMemoryPersistence, setPersistence, signInWithEmailAndPassword} from 'firebase/auth'
import {connectFirestoreEmulator} from 'firebase/firestore'
import {connectFunctionsEmulator, getFunctions, httpsCallable} from 'firebase/functions'
import {auth, db} from '../firebase/config'
import {localRole,salesRole} from '../localCare'

async function previewSignIn(name:string){
  const {user}=await signInWithEmailAndPassword(auth,name+'@care.example.invalid','kapt-local-'+name)
  const params=new URLSearchParams(location.search)
  if(params.has('quickLogin') && ['admin','seller','lead','agent','manager'].includes(name)){
    const response=await fetch('/__kapt_preview_session',{method:'POST',headers:{Authorization:'Bearer '+await user.getIdToken()}})
    if(!response.ok)throw Error('Local session unavailable')
  }
  if(params.has('quickLogin')){
    params.delete('quickLogin')
    history.replaceState(null,'',location.pathname+'?'+params+location.hash)
  }
}

export async function start() {
  if ((!localRole && !salesRole) || auth.app.options.projectId !== 'demo-kapt-local') throw new Error('Invalid preview')
  connectAuthEmulator(auth,'http://127.0.0.1:9198',{disableWarnings:true})
  connectFirestoreEmulator(db,'127.0.0.1',8188)
  const functions = getFunctions(auth.app)
  connectFunctionsEmulator(functions,'127.0.0.1',5101)
  await setPersistence(auth,salesRole==='buyer'?browserSessionPersistence:inMemoryPersistence)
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
  return <main className="mx-auto max-w-xl space-y-4 p-8">
    <h1 className="text-2xl font-semibold">{salesRole?'Sales preview unavailable or link expired':'Local Customer Care is unavailable'}</h1>
    <p>Start the Firebase emulators with <code>npm run care:local</code> and check the preview account is active.</p>
    <button className="rounded-full bg-primary px-4 py-2 text-primary-foreground" onClick={()=>location.reload()}>Retry</button>
    <a className="ml-4 underline" href="/">Back to KAPT</a>
  </main>
}
