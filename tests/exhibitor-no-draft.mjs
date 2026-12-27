// Test the normal account form with the draft collection unavailable.
// Only the isolated emulator database gets the temporary rules.
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {db,uid,login} from './organiser-local.mjs'

const database='signup-without-drafts'
const config=JSON.parse(readFileSync('firebase-applet-config.json','utf8'))
assert.notEqual(config.firestoreDatabaseId,database)
const rules=readFileSync('firestore.rules','utf8').replaceAll('match /onboardingDrafts/{uid}', 'match /disabledDrafts/{uid}')
const response=await fetch('http://127.0.0.1:8188/emulator/v1/projects/demo-kapt-local/databases/'+database+':securityRules',{
 method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({rules:{files:[{name:'firestore.rules',content:rules}]}})
})
assert(response.ok,await response.text())
const {getFirestore}=createRequire(new URL('../care/package.json',import.meta.url))('firebase-admin/firestore')
const isolated=getFirestore(db.app,database)
for(const id of ['terms','privacy']){
 const path='legalDocuments/'+id
 await isolated.doc(path).set((await db.doc(path).get()).data())
}
const browser=await chromium.launch({channel:'chrome'})
const p=await browser.newPage({viewport:{width:390,height:844}})
p.setDefaultTimeout(8500)
await p.route('**/firebase-applet-config.json*',async route=>{
 const response=await route.fetch()
 await route.fulfill({response,body:(await response.text()).replaceAll(config.firestoreDatabaseId,database)})
})
const button=name=>p.getByRole('button',{name,exact:true})
try{
 await login(p,true,undefined,/^Exhibitor/)
 await p.getByText(/Let’s reconnect|Draft sync unavailable/).first().waitFor()
 await p.getByText('Draft sync unavailable',{exact:true}).waitFor()
 await p.getByLabel('Full name').fill('Test Exhibitor')
 await button('Continue').click()
 await p.getByLabel('Organisation name').fill('Exhibitor test')
 await p.getByLabel('Country').fill('Kenya')
 await button('Continue').click()
 await button('Skip').click()
 assert(await button('Create account').isDisabled())
 await p.getByRole('checkbox').check()
 await button('Create account').click()
 await p.locator('[data-page=workspace]').waitFor()
 assert.equal((await isolated.doc('users/'+uid).get()).data().role,'exhibitor')
 assert(!(await isolated.doc('onboardingDrafts/'+uid).get()).exists)
 console.log('PASS denied drafts, consent, exhibitor profile and workspace')
} catch(e){console.error((await p.locator('body').innerText()).slice(0,400));throw e}
finally{await browser.close();await isolated.terminate();await db.terminate()}
