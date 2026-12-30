// Opt-in data for the local Leads comparison. Never replace existing leads or assignments.
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
const requireCare=createRequire(new URL('../care/package.json',import.meta.url))
const {initializeApp}=requireCare('firebase-admin/app')
const {getFirestore,FieldValue}=requireCare('firebase-admin/firestore')
process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8188'
const projectId='demo-kapt-local'
const config=JSON.parse(readFileSync(new URL('../firebase-applet-config.json',import.meta.url)))
const db=getFirestore(initializeApp({projectId}),config.firestoreDatabaseId)
const workspace=db.doc('workspaces/care-preview-workspace')
const ws=(await workspace.get()).data()
if(ws?.ownerUid!=='care-preview-customer'||ws.exhibitionId!=='care-preview-event')throw Error('Start the KAPT demo emulators first')
const members=['Maya Patel','Alex Kim','Grace Otieno']
const leads=[
 ['Sara Malik','Delta Solar','Hot','Annual supply',12500],
 ['Ayesha Khan','Acacia Studio','Cold','Product catalogue',1200],
 ['Daniel Ortiz','Lakeview Textiles','Warm','Wholesale pricing',4500],
 ['Ravi Mehta','Jua Energy','Warm','Site visit',6400],
 ['Lena Park','Nuru Logistics','Hot','Distribution deal',18000],
 ['Omar Siddiqui','Mara Foods','Cold','Samples',800],
]
const day=offset=>new Date(Date.now()+offset*86400000).toISOString().slice(0,10)
const stamp=FieldValue.serverTimestamp()
const batch=db.batch()
async function add(path,data){
 const ref=workspace.collection(path).doc(data.id)
 if(!(await ref.get()).exists)batch.create(ref,{...data,createdAt:stamp})
}
for(const [i,name] of members.entries())await add('teamMembers',{id:'ds2-team-'+i,name,email:'team'+i+'@example.invalid',roleTitle:'Sales',status:'active'})
for(const [i,[fullName,company,rating,interestCategory,estimatedValue]] of leads.entries()){
 await add('leads',{id:'ds2-lead-'+i,workspaceId:workspace.id,exhibitionId:ws.exhibitionId,exhibitionName:ws.exhibitionName,
  fullName,email:'lead'+i+'@example.invalid',company,source:'Manual entry',rating,interestCategory,estimatedValue,
  priorityTag:i===4?'VIP':i===3?'Decision Maker':'None',assignedTo:members[[0,1,0,1,1,0][i]],
  followUpDate:day([2,4,3,1,0,6][i]),consentGranted:true,captureDay:day([-5,0,-1,-4,-2,-3][i]),updatedAt:stamp})
}
console.log((await batch.commit()).length,'demo records added')
await db.terminate()
