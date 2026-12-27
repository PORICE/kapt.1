import assert from 'node:assert/strict'
export async function checkReveal(p,role){
 const modal=p.locator('dialog.space-reveal')
 const slider=modal.getByRole('slider')
 try{
 await slider.waitFor({timeout:35000})
 for(const [size,width,height] of [['desktop',1440,940],['mobile',390,844]]){
   await p.setViewportSize({width,height})
   await p.waitForTimeout(350)
   assert(await modal.evaluate(el=>el.scrollWidth<=el.clientWidth&&el.scrollHeight<=el.clientHeight))
   await p.screenshot({path:'build/reveal-after-'+role+'-'+size+'.png'})
 }
 if(role==='partner')await modal.getByText('Open without sliding').click()
 else if(role==='organiser')await slider.press('End')
 else{
   const {x,y,width,height}=await slider.boundingBox()
   await p.mouse.move(x+26,y+height/2)
   await p.mouse.down()
   await p.mouse.move(x+width-15,y+height/2,{steps:18})
   await p.mouse.up()
 }
 await modal.getByText('Welcome to KAPT').waitFor()
 await modal.waitFor({state:'detached'})
 await p.reload()
 await p.locator('[data-page=workspace]').waitFor()
 assert.equal(await modal.count(),0)
 console.log('PASS '+role+' reveal and return')
 }catch(e){console.error('reveal',await modal.allTextContents());throw e}
}
