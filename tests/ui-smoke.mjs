import { chromium } from '@playwright/test';
import { build } from 'esbuild';
import { readdirSync } from 'node:fs';
import assert from 'node:assert/strict';

// Exercise real React components without credentials or Firebase writes.
const fixture = `
import {createRoot} from 'react-dom/client';
import {ToolkitProvider} from './src/design-system/components/Feedback';
import {MonthGridCalendar} from './src/components/MonthGridCalendar';
import {ExhibitorServiceDirectory,ProviderServiceQuotes} from './src/components/ServiceMarketplacePanel';
import {Drawer} from './src/design-system/components/Primitives';
import {useState} from 'react';
function Example(){
  const [open, setOpen] = useState(false);
  return <ToolkitProvider><main data-dashboard="true" style={{padding:16}}>
    <button onClick={()=>setOpen(true)}>View details</button>
    <Drawer open={open} onClose={()=>setOpen(false)} title="Test details"><button onClick={()=>setOpen(false)}>Close</button></Drawer>
    <MonthGridCalendar exhibitions={[{id:'a',name:'Test exhibition',startDate:'2026-12-01',city:'Nairobi',country:'Kenya'}]}
      monthKey="2026-12" onMonthKeyChange={()=>{}} onOpenExhibition={()=>setOpen(true)}/>
    <ExhibitorServiceDirectory workspace={{id:'test'}} userId="buyer" canRequest />
    <ProviderServiceQuotes userId="seller"/>
  </main></ToolkitProvider>;
}
createRoot(document.body.appendChild(document.createElement('div'))).render(<Example/>);
`;
const fake = `
export const useAuth = () => ({user:{uid:'sample'},isSuperAdmin:false});
const items = [{id:'one',title:'Test photography',providerName:'Fixture',providerUid:'seller',category:'photo',location:'Nairobi',description:'Stand photos'}];
const requests = [], observers = new Set();
const publish = () => observers.forEach(update => update());
export function onSnapshot(list, callback) {
  const update = () => callback({docs:list.map(record=>({id:record.id,data:()=>record}))});
  observers.add(update); update(); return ()=>observers.delete(update);
}
export const SERVICE_CATEGORIES = {photo:'Photography'};
export const serviceListingsQuery = ()=>items;
export const exhibitorServiceRequestsQuery = ()=>requests;
export const providerServiceRequestsQuery = ()=>requests;
let rejectOnce=true;
export function createServiceQuoteRequest(listing,workspace,user,details) {
  if (rejectOnce) { rejectOnce=false; throw new Error('Simulated request failure') }
  requests.push({id:'r', requesterUid:user, workspaceId:workspace.id, providerUid:listing.providerUid, serviceTitle:listing.title,providerName:'Fixture',companyName:'Test',exhibitionName:'Expo',status:'Requested',details});
  publish();
}
export function submitServiceQuote(id,quote) {
  Object.assign(requests[0],{status:'Quoted',quote}); publish();
}
export const withdrawServiceQuoteRequest = ()=>{}, saveServiceListing = ()=>{}, serviceProvidersQuery = ()=>[], adminServiceRequestsQuery = ()=>requests;
`;
const bundle = await build({
  stdin:{contents:fixture, loader:'tsx', resolveDir:process.cwd()}, bundle:true, write:false, jsx:'automatic',
  plugins:[{name:'fixtures',setup(builder){
    builder.onResolve({filter:/firebase\/(firestore|marketplaceService|authContext)$/},()=>({path:'store',namespace:'fixture'}));
    builder.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:fake}));
  }}]
});
const browser = await chromium.launch({channel:process.env.CHROME_CHANNEL || 'chrome'});
try {
  const full = process.env.KAPT_GLASS === 'full'
  const page = await browser.newPage({reducedMotion:full?'no-preference':'reduce'});
  page.setDefaultTimeout(full ? 60000 : 6000);
  const errors = [];
  page.on('pageerror', error=>errors.push(error.message));
  const widths = [1920,1440,1280,1024,768,430,390,320];
  async function checkWidths(label) {
    for (const width of widths) {
      await page.setViewportSize({width,height:850});
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
      const overflow = await page.evaluate(()=>document.documentElement.scrollWidth - innerWidth);
      assert.ok(overflow <= 1, label+' overflow '+overflow+'px at '+width);
    }
    console.log(label, widths.join(', '));
  }
  await page.goto('http://localhost:3000/',{waitUntil:'domcontentloaded'});
  const launch = page.locator('#launch [role=slider]')
  await launch.waitFor({timeout:60000})
  await launch.press('End')
  await page.locator('#launch').waitFor({state:'detached',timeout:12000})
  await page.locator('main h1').first().waitFor();
  await checkWidths('Public page');
  if (full) {
    await page.route('**/quote-test?glass=full', route=>route.fulfill({contentType:'text/html',body:'<body></body>'}))
    await page.goto('http://localhost:3000/quote-test?glass=full')
  } else await page.goto('about:blank');
  await page.setContent('<!doctype html><html><body></body></html>');
  const css = readdirSync('dist/assets').find(file=>file.endsWith('.css'));
  await page.addStyleTag({path:'dist/assets/'+css});
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  const click = name=>page.getByRole('button',{name,exact:true}).click();
  if (full) await page.locator('[data-glass-ready]').first().waitFor({state:'attached'})
  await click('View details');
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({state:'hidden'});
  await page.waitForFunction(()=>document.activeElement.textContent==='View details',undefined,{timeout:1000});
  await page.getByRole('button',{name:/Test exhibition/}).click();
  await click('Close');
  const search = page.locator('input[type=search]');
  await search.fill('unmatched');
  await page.getByText('No matching listings').waitFor();
  await search.clear();
  await page.locator('#service-category-filter').selectOption('photo');
  await page.locator('#service-category-filter').selectOption('');
  await page.getByRole('button',{name:/Test photography/}).click();
  await click('Enquire');
  await click('Send quote request');
  await page.getByText('Select at least one service.').waitFor();
  const choice = page.getByRole('checkbox',{name:'Stand photography'});
  await choice.click();
  await page.getByLabel('Additional details').fill('Team of four');
  await click('Cancel');
  await click('Enquire');
  assert.ok(await choice.isChecked());
  assert.equal(await page.getByLabel('Additional details').inputValue(),'Team of four');
  await checkWidths('Quote editor and calendar');
  await click('Send quote request');
  await page.getByText(/Could not send the request/).waitFor();
  assert.ok(await choice.isChecked());
  await click('Send quote request');
  await page.getByText(/Requested services: Stand photography\s+Team of four/).first().waitFor();
  await click('Respond with quote');
  await page.fill('[name=amount]','45000');
  await page.fill('[name=currency]','KES');
  await page.fill('[name=terms]','Delivery within two days.');
  await checkWidths('Provider editor');
  await click('Send quote');
  await page.getByText('Quote received',{exact:true}).filter({visible:true}).waitFor();
  assert.equal(await page.getByText('Delivery within two days.',{exact:true}).count(),2);
  await checkWidths('Submitted quote');
  await page.getByText('Quote sent',{exact:true}).filter({visible:true}).waitFor();
  assert.ok((await page.getByText(/45,000/).count()) >= 2);
  assert.deepEqual(errors,[]);
  console.log('PASS — local fixtures, both quote panels, mobile calendar and drawer');
} finally {
  await browser.close();
}
