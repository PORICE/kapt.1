import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {workspaceBundle} from './workspace-fixture.mjs'
const seed=''
const code=(await workspaceBundle(seed)).outputFiles[0].text
const css=fs.readFileSync('dist/assets/'+fs.readdirSync('dist/assets').find(x=>x.startsWith('index-')&&x.endsWith('.css')),'utf8')

const browser=await chromium.launch({channel:'chrome'})
try{
const p=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:'reduce'})
p.setDefaultTimeout(4000)
p.on('pageerror',e=>console.log(e.message))
await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:'<!doctype html><div id="root"></div>'}):r.request().url().endsWith('woff2')?r.fulfill({path:'dist'+new URL(r.request().url()).pathname}):r.abort())
await p.goto('http://localhost:3000/organiser')
await p.addStyleTag({content:css})
await p.addScriptTag({content:code})
const nav=label=>p.locator('aside nav button[aria-label="'+label+'"]').click()
const button=name=>p.getByRole('button',{name,exact:true}).first()
async function open(role){
 await p.goto('http://localhost:3000/'+role)
 await p.addStyleTag({content:css})
 await p.addScriptTag({content:code})
}

await open('onboarding')
await p.getByRole('radio',{name:/partner/i}).first().press('Space')
await button('Continue').press('Enter')
const org=p.getByLabel('Organisation name')
await org.waitFor()
await button('Continue').press('Enter')
await p.locator('#ob-organisationName:focus').waitFor()
assert.equal(await org.getAttribute('aria-describedby'),'err-organisationName')
await org.fill('Local test')
await p.getByLabel('Country').fill('Kenya')
await button('Continue').press('Enter')
await p.setViewportSize({width:375,height:840})
const help=button('Help & Support')
await help.press('Enter')
const support=p.getByRole('dialog',{name:'Help & Support'})
await support.getByRole('link',{name:'Email support@kapt.com'}).waitFor()
await p.keyboard.press('Escape')
await p.getByRole('button',{name:'Help & Support'}).and(p.locator(':focus-visible')).waitFor()
await p.getByLabel('Phone').fill('invalid')
await button('Review').press('Enter')
await p.locator('#ob-phone:focus').waitFor()
assert.equal(await p.locator('#ob-phone').getAttribute('aria-describedby'),'err-phone')
await button('Skip').press('Enter')
assert.equal(await button('Create account').isDisabled(),true)
assert.ok((await p.locator('label[for=ob-consent]').boundingBox()).height>=44)
assert.equal(await p.locator('#ob-consent').isChecked(),false)
assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
console.log('PASS keyboard onboarding, linked field guidance, error focus, consent gating and mobile targets')
}finally{await browser.close()}
