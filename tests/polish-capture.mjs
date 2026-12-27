import {chromium} from '@playwright/test'
const browser=await chromium.launch({channel:'chrome'})
const before=process.argv.includes('--before')
try{
for(const [name,url,selector] of [
 ['admin','?careLocal=admin#admin/overview','[data-page=admin]'],
 ['sales','?salesLocal=seller#sales/home','main'],
 ['care','?careLocal=agent#care/overview','main'],
 ['visitor','?salesLocal=visitor&exhibition=sales-preview-expo&ws=visitor-preview&mode=qr','input[type=email]'],
 ['shared','onboarding?salesLocal=buyer','.ob-primary']
]){
const p=await browser.newPage()
try{
await p.goto('http://localhost:3000/'+url)
await p.locator(!before&&['admin','care','sales'].includes(name)?'.staff-access':selector).first().waitFor({timeout:24000})
for(const [size,width,height] of [['desktop',1440,940],['mobile',390,844]]){
 await p.setViewportSize({width,height})
 await p.waitForTimeout(850)
 if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('Overflow '+name)
 await p.screenshot({path:'build/polish-'+(before?'before':'after')+'-'+name+'-'+size+'.png',fullPage:true})
}
console.log('PASS',name)
}catch(e){console.log(name,e.message.slice(0,140),(await p.locator('body').innerText()).slice(0,90))}
await p.close()
}
}finally{await browser.close()}