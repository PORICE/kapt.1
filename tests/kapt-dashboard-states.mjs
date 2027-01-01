import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {workspaceBundle} from './workspace-fixture.mjs'

const seed=`
records.exhibitions=[{id:'e',name:'Design preview',organiserUid:'sample',organiserName:'Exhibition team',city:'Nairobi',country:'Kenya',venue:'Sample venue',industry:'Design',startDate:'2030-05-01',endDate:'2030-05-03',status:'Upcoming',primaryColor:'#111315',expectedExhibitors:50}]
records.workspaces=[{id:'w',exhibitionId:'e',exhibitionName:'Design preview',ownerUid:'sample',organiserUid:'sample',companyName:'Example Ltd',standNumber:'A4',licenceStatus:'active',readinessPercent:40}]
records.partners=[{id:'p',rating:4.5,ownerUid:'sample',companyName:'Example partner',serviceLocations:'Nairobi',verified:true,capabilities:'Design',portfolioHighlight:'Exhibitions'}]
module.exports.where=field=>field; module.exports.query=(path,...filters)=>path;
const initial=module.exports.getDocs;
module.exports.getDocs=path=>{
 if(path==='tasks'||path==='expenses'||path==='teamMembers'||path==='documents'||path==='leads'||path==='appointments'||path==='announcements')return initial('workspaces');
 const params=new URLSearchParams(location.search);
 if(params.get('fail')===path && !window.retryRecords)return Promise.reject(Error('Sample lookup failed'));
 if(params.get('hold')===path && !window.allowRecords)return new Promise(resolve=>{window.releaseRecords=()=>{window.allowRecords=true;resolve(initial(path))}});
 return initial(path);
}
`
const code=(await workspaceBundle(seed)).outputFiles[0].text
const css=fs.readFileSync('dist/assets/'+fs.readdirSync('dist/assets').find(x=>x.endsWith('.css')),'utf8')
const browser=await chromium.launch({channel:'chrome'})
try{
const p=await browser.newPage({viewport:{width:1440,height:960},reducedMotion:'reduce'})
p.setDefaultTimeout(10000)
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:'<!doctype html><div id="root"></div>'}):r.request().url().endsWith('woff2')?r.fulfill({path:'dist'+new URL(r.request().url()).pathname}):r.abort())
async function open(path){
 await p.goto('http://localhost:3000'+path)
 await p.addStyleTag({content:css})
 await p.addScriptTag({content:code})
}
for(const [role,hold,loading,operation,extra] of [
 ['exhibitor','projects','Loading exhibition dashboard…','exhibitor records',''],
 ['organiser','invitations','Loading organiser dashboard…','your workspace','&organiserEvent=e'],
 ['partner','partners','Loading Stand Builder Partner dashboard…','partner records',''],
]){
 await open('/'+role+'?hold='+hold+extra+'#'+role+'/overview')
 const state=p.getByRole('status',{name:loading,exact:true})
 await state.waitFor()
 assert.equal(await state.locator('button,input,select,a[href],[tabindex]').count(),0)
 await p.waitForFunction(()=>typeof window.releaseRecords==='function')
 await p.evaluate(()=>window.releaseRecords())
 await state.waitFor({state:'hidden'})
 await p.locator('main .snapshot').first().waitFor()
 assert.equal(await p.locator('[data-load-failure]').count(),0)
 console.log('PASS',role,'overview loading skeleton and transition to content')

 await open('/'+role+'?fail='+hold+extra+'#'+role+'/overview')
 const failure=p.locator('[data-load-failure]')
 await failure.waitFor()
 assert.match(await failure.innerText(),new RegExp('Could not load '+operation))
 assert.match(await failure.innerText(),/Retry/)
 await p.evaluate(()=>window.retryRecords=true)
 await failure.getByRole('button',{name:'Retry',exact:true}).click()
 await failure.waitFor({state:'hidden'})
 await p.locator('main .snapshot').first().waitFor()
 console.log('PASS',role,'overview error state and retry recovery')
}
assert.deepEqual(errors,[])
console.log('PASS dashboard loading and error states for exhibitor, organiser and partner overviews')
}finally{await browser.close()}
