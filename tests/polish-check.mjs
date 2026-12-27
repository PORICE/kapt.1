import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({reducedMotion:'reduce'})
 const base='http://localhost:3000/'
 for(const [size,width] of [['desktop',1440],['mobile',390]]){
  await p.setViewportSize({width,height:844})
  await p.goto(base+'build/polish-'+size+'.html')
  assert(await p.evaluate(()=>document.images.length===16&&[...document.images].every(img=>img.naturalWidth>0)&&document.documentElement.scrollWidth<=innerWidth))
  console.log('PASS',size,'16 comparison captures')
 }
 await p.setViewportSize({width:320,height:640})
 await p.goto(base+'onboarding?salesLocal=buyer')
 await p.getByText('Let’s get started').click()
 assert.equal(await p.locator('.ob-scene').count(),0)
 await p.getByRole('button',{name:'Preview'}).click()
 await p.locator('.ob-scene').waitFor()
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await p.goto(base+'?salesLocal=visitor&exhibition=sales-preview-expo&ws=visitor-preview&mode=qr')
 await p.getByLabel('Full name').fill('  ')
 await p.getByLabel('Company',{exact:true}).fill('Local')
 await p.getByLabel('Email',{exact:true}).fill('local@example.invalid')
 await p.getByRole('checkbox').check()
 await p.getByRole('button',{name:'Share details'}).click()
 await p.locator('input[name=fullName][aria-invalid=true]:focus').waitFor()
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 console.log('PASS 320 px reduced motion, deferred preview, visitor error focus')
}finally{await b.close()}
