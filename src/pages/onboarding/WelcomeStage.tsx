import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Shell, SelectCards } from './Shell'
import { Account } from './Account'
import { flow, type Draft } from './flow'
import { getTenantProfile } from '../../tenant/tenantProfile'

export const intentKey = 'kapt.setup.intent'
export function WelcomeStage({visit}:{visit:()=>void}){
  const [mode,setMode]=useState<'welcome'|'role'|'signup'|'signin'>('welcome')
  const [role,select]=useState<Draft['selectedRole']>('')
  function account(next:'signup'|'signin'){
    try {sessionStorage.setItem(intentKey,next==='signup'?role:'')} catch { /* Select after sign-in */ }
    setMode(next)
  }
  if(mode==='signup'||mode==='signin')return <Account initial={mode} role={role} back={()=>setMode(mode==='signup'?'role':'welcome')}/>
  if(mode==='role')return <Shell {...flow(role)[0]} role={role} back={()=>setMode('welcome')}>
    <SelectCards role={role} select={select} visit={visit}/>
    <div className="ob-actions"><button className="ob-primary" disabled={!role} onClick={()=>account('signup')}>Continue <ArrowRight/></button></div>
  </Shell>
  return <Shell title={'Welcome to ' + getTenantProfile().name + '.'} hint="Your next exhibition experience starts here." role="">
    <div className="ob-stack">
      <button className="ob-primary" onClick={()=>setMode('role')}>Let’s get started <ArrowRight/></button>
      <button className="ob-secondary" onClick={()=>account('signin')}>Already have an account? Sign in</button>
      <button onClick={visit}>Explore as a visitor</button>
      <details className="staff-links"><summary>Staff sign-in</summary>
        <a href="/#admin/overview">Super Admin</a><a href="/#sales/home">Sales</a><a href="/#care/overview">Customer Care</a>
      </details>
    </div>
  </Shell>
}
