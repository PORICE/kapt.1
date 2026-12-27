import { useState } from 'react'
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail } from 'firebase/auth'
import { auth } from '../../firebase/config'
import { useAuth } from '../../firebase/authContext'
import { Shell } from './Shell'
import type { Draft } from './flow'

type Mode = 'signin' | 'signup' | 'reset'
export function Account({initial, back, role}:{initial:Mode;back:()=>void;role:Draft['selectedRole']}) {
  const {user,signInWithGoogle,signOutUser}=useAuth()
  const [mode,setMode]=useState(initial)
  const [email,setEmail]=useState('')
  const [busy,setBusy]=useState(false)
  const [note,setNote]=useState('')
  const [error,setError]=useState('')
  const signup=mode==='signup', reset=mode==='reset'
  function change(next:Mode){setMode(next);setNote('');setError('')}
  async function run(operation:()=>Promise<void>){
    setBusy(true);setError('');setNote('')
    try{await operation()}catch(e){
      const code=(e as {code?:string}).code
      setError(code==='auth/email-already-in-use'?'Try signing in or resetting your password.':
        code==='auth/too-many-requests'?'Please wait before trying again.':
        code==='auth/operation-not-allowed'?'Email access is unavailable. Try Google instead.':
        code==='auth/network-request-failed'?'Check your connection and try again.':
        code==='auth/weak-password' || code==='auth/password-does-not-meet-requirements'?'Choose a stronger password.':
        'Couldn’t continue. Check your details or try again.')
    }finally{setBusy(false)}
  }
  const title=user?'Verify your email.':reset?'Reset your password.':signup?'Create your account.':'Welcome back.'
  const action=user?'I’ve verified my email':reset?'Send reset link':signup?'Create account':'Sign in'
  return <Shell title={title} role={role} back={user?()=>void signOutUser():back}
    hint={user?'Open the verification link sent to '+user.email+', then return here.':reset?'Enter your account email to request a reset link.':'Use Google or continue with your email.'}>
    <form className="ob-stack" onSubmit={e=>{
      e.preventDefault()
      const password = new FormData(e.currentTarget).get('password') as string
      void run(async()=>{
        if(user){
          await user.reload()
          if(user.emailVerified){await user.getIdToken(true);location.reload()}
          else setError('Email not verified yet. Check your inbox or resend the link.')
        }else if(reset){
          try { await sendPasswordResetEmail(auth,email.trim()) }
          catch(e){ if((e as {code:string}).code!=='auth/user-not-found') throw e }
          setNote('If this address has an account, check your inbox for a reset link.')
        }else if(signup){
          const result=await createUserWithEmailAndPassword(auth,email.trim(),password)
          await sendEmailVerification(result.user)
        }else await signInWithEmailAndPassword(auth,email.trim(),password)
      })
    }}>
      {!user && <>
        {!reset && <button type="button" className="ob-secondary" disabled={busy} onClick={()=>run(signInWithGoogle)}>Continue with Google</button>}
        <label>Email<input required type="email" autoComplete="email" maxLength={120} value={email} onChange={e=>setEmail(e.target.value)}/></label>
        {!reset && <label>Password<input key={mode} name="password" required type="password" minLength={signup?10:undefined} autoComplete={signup?'new-password':'current-password'}/>{signup && <small>Use at least 10 characters.</small>}</label>}
      </>}
      {error && <p role="alert">{error}</p>}
      {note && <p role="status">{note}</p>}
      <button className="ob-primary" disabled={busy}>{busy?'Please wait…':action}</button>
      {user?<button type="button" disabled={busy} onClick={()=>run(async()=>{await sendEmailVerification(user);setNote('Verification link sent.')})}>Resend verification email</button>:<>
        {!signup&&!reset&&<button type="button" onClick={()=>change('reset')}>Forgot password?</button>}
        <button type="button" onClick={()=>change(reset||signup?'signin':'signup')}>{reset||signup?'Sign in':'Create an account'}</button>
      </>}
    </form>
  </Shell>
}
