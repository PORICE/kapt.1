import {randomUUID} from 'node:crypto'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {issueLicenses,assignLicense,inventory,parseExhibitorRows,assignLicenseBulk,inviteLicenseHolder} from '../care/license-service.mjs'
import {fingerprint} from '../care/license-keys.mjs'

process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8188'
const local=createRequire(new URL('../care/package.json',import.meta.url))
const {initializeApp,deleteApp}=local('firebase-admin/app')
const {getFirestore}=local('firebase-admin/firestore')
const app=initializeApp({projectId:'demo-kapt-local'},'distribution-test')
const db=getFirestore(app,local('../firebase-applet-config.json').firestoreDatabaseId)
const organiser='qa-'+randomUUID()
const auth={uid:organiser,token:{email_verified:true}}
const event=db.collection('exhibitions').doc(organiser)
const allocation=db.collection('moduleAllocations').doc(organiser)
const licenses=db.collection('moduleLicenses')
const assignments=db.collection('moduleAssignments')
const assign=(licenseId,fields={})=>assignLicense(db,auth,{allocationId:organiser,licenseId,exhibitorName:'Acme Expo Ltd',contactEmail:'stand@acme.example',...fields})

try{
  await event.create({organiserUid:organiser,status:'Upcoming',name:'QA Distribution Expo'})
  await allocation.create({organiserUid:organiser,exhibitionId:organiser,purchased:3,generated:0,status:'approved',
    modules:['Live'],transactionId:organiser})
  const keys=await issueLicenses(db,auth,{allocationId:organiser,requestId:randomUUID(),quantity:3})
  const ids=keys.map(fingerprint)

  // 20.01 · individual assignment stores only the assigned details and emits no raw key.
  const first=await assign(ids[0],{exhibitorName:'  Acme Expo Ltd  ',contactEmail:' Stand@Acme.Example ',standNumber:' B24 '})
  assert.deepEqual(first,{licenseFingerprint:ids[0],masked:first.masked,exhibitionId:organiser,modules:['Live'],
    exhibitorName:'Acme Expo Ltd',contactEmail:'stand@acme.example',standNumber:'B24',status:'assigned'})
  const stored=(await licenses.doc(ids[0]).get()).data()
  assert.equal(stored.status,'assigned')
  assert.equal(stored.assignedName,'Acme Expo Ltd')
  assert.equal(stored.assignedEmail,'stand@acme.example')
  assert.equal(stored.standNumber,'B24')
  assert.ok(stored.assignedAt)
  assert.ok(!JSON.stringify(stored).includes(keys[0].slice(5)))
  const holder=(await assignments.doc(organiser+'__stand@acme.example').get()).data()
  assert.equal(holder.licenseFingerprint,ids[0])
  assert.equal(holder.status,'assigned')

  // Duplicate exhibitor (same email in another case or spacing) is refused.
  await assert.rejects(assign(ids[1],{contactEmail:'  STAND@acme.EXAMPLE '}),/already assigned/)
  assert.equal((await licenses.doc(ids[1]).get()).get('status'),'generated')

  // Assigned licenses cannot be assigned again, and stand number is optional.
  const second=await assign(ids[1],{exhibitorName:'Beta Booth',contactEmail:'beta@booth.example',standNumber:undefined})
  assert.equal(second.standNumber,'')
  assert.equal(second.status,'assigned')
  await assert.rejects(assign(ids[0],{exhibitorName:'Other',contactEmail:'other@booth.example'}),/not available/)

  // Input, ownership and allocation guards.
  for(const fields of [{exhibitorName:'A'},{contactEmail:'not-an-email'},{contactEmail:'a/b@expo.test'},{standNumber:'x'.repeat(33)}]){
    await assert.rejects(assign(ids[2],fields),/Invalid/)
  }
  await assert.rejects(assignLicense(db,{...auth,uid:'someone-else'},{allocationId:organiser,licenseId:ids[2],exhibitorName:'Gamma',contactEmail:'g@expo.test'}),/Allocation unavailable/)
  await assert.rejects(assignLicense(db,{...auth,token:{email_verified:false}},{allocationId:organiser,licenseId:ids[2],exhibitorName:'Gamma',contactEmail:'g@expo.test'}),/Authentication required/)

  const third=await assign(ids[2],{exhibitorName:'Gamma Stand',contactEmail:'gamma@expo.test'})
  assert.equal(third.status,'assigned')
  assert.equal((await assignments.where('allocationId','==',organiser).get()).size,3)
  const summary=await inventory(db,auth,organiser)
  assert.deepEqual(summary,{purchased:3,generated:3,available:0,unassigned:0,assigned:3,activated:0,awaiting:3,unavailable:0})
  console.log('PASS 20.01 individual assignment, optional stand, duplicate exhibitor refused, ownership guards and inventory counts')

  // 20.02 · bulk import assigns every valid row and reports the bad rows.
  const bulkAllocation=db.collection('moduleAllocations').doc(organiser+'-bulk')
  await bulkAllocation.create({organiserUid:organiser,exhibitionId:organiser,purchased:7,generated:0,status:'approved',
    modules:['Live'],transactionId:organiser+'-bulk'})
  const bulkKeys=await issueLicenses(db,auth,{allocationId:bulkAllocation.id,requestId:randomUUID(),quantity:5})
  const bulkIds=bulkKeys.map(fingerprint)
  await assignLicense(db,auth,{allocationId:bulkAllocation.id,licenseId:bulkIds[0],exhibitorName:'Acme Existing',contactEmail:'existing@acme.example'})
  const csv=await parseExhibitorRows('\uFEFFExhibitor Name,Contact Email,Stand Number\r\n"Delta, Stand",delta@expo.test,C12\r\nAcme Again,EXISTING@acme.example,B24\r\nBad Email,not-an-email,\r\nEcho Booth,echo@expo.test,\r\nDelta Dup,delta@expo.test,C13\r\n,x@y.test,\r\nShort Row,only@one.test\r\n')
  assert.equal(csv.rows.length,6)
  assert.deepEqual(csv.errors,[{row:8,code:'invalid_row',message:'Row has 2 fields, expected 3'}])
  assert.equal(csv.rows[0].exhibitorName,'Delta, Stand')
  const bulk=await assignLicenseBulk(db,auth,{allocationId:bulkAllocation.id,rows:csv.rows})
  assert.deepEqual(bulk.summary,{total:6,assigned:2,failed:4})
  assert.deepEqual(bulk.assigned.map(a=>[a.row,a.contactEmail]),[[2,'delta@expo.test'],[5,'echo@expo.test']])
  assert.deepEqual(bulk.errors.map(e=>[e.row,e.code]),[[3,'duplicate'],[4,'invalid_email'],[6,'duplicate'],[7,'invalid_name']])
  assert.ok(bulk.assigned.every(a=>a.masked.startsWith('KAPT-…-') && !bulkKeys.some(k=>JSON.stringify(a).includes(k.slice(5)))))

  // Remaining inventory runs out per row; the earlier valid row still succeeds.
  const more=await assignLicenseBulk(db,auth,{allocationId:bulkAllocation.id,rows:[
    {row:2,exhibitorName:'Foxtrot',contactEmail:'foxtrot@expo.test',standNumber:''},
    {row:3,exhibitorName:'Golf',contactEmail:'golf@expo.test',standNumber:''},
    {row:4,exhibitorName:'Hotel',contactEmail:'hotel@expo.test',standNumber:''},
  ]})
  assert.deepEqual(more.summary,{total:3,assigned:2,failed:1})
  assert.deepEqual(more.errors,[{row:4,contactEmail:'hotel@expo.test',code:'no_inventory',message:'License not available'}])
  assert.throws(()=>parseExhibitorRows('Exhibitor Name,Stand Number\nA,B1'),/Invalid template/)
  assert.throws(()=>parseExhibitorRows(''),/Invalid template/)
  await assert.rejects(assignLicenseBulk(db,{...auth,uid:'someone-else'},{allocationId:bulkAllocation.id,rows:[{exhibitorName:'X',contactEmail:'x@y.test'}]}),/Allocation unavailable/)
  console.log('PASS 20.02 CSV header mapping, mixed valid and invalid rows, duplicate rows, inventory exhaustion and error report')

  // 20.03 · organiser invitations queue for assigned licenses only and carry no raw key.
  const inviteAllocation=db.collection('moduleAllocations').doc(organiser+'-invite')
  await inviteAllocation.create({organiserUid:organiser,exhibitionId:organiser,purchased:2,generated:0,status:'approved',
    modules:['Prepare','Results'],transactionId:organiser+'-invite'})
  const inviteIds=(await issueLicenses(db,auth,{allocationId:inviteAllocation.id,requestId:randomUUID(),quantity:2})).map(fingerprint)
  await assert.rejects(inviteLicenseHolder(db,auth,{allocationId:inviteAllocation.id,licenseId:inviteIds[0],origin:'http://localhost:3000'}),/License not assigned/)
  await assignLicense(db,auth,{allocationId:inviteAllocation.id,licenseId:inviteIds[0],exhibitorName:'Bennie Booth',contactEmail:'bennie@expo.test',standNumber:'B24'})
  const invite=await inviteLicenseHolder(db,auth,{allocationId:inviteAllocation.id,licenseId:inviteIds[0],origin:'http://localhost:3000/'})
  assert.equal(invite.status,'queued')
  assert.equal(invite.inviteCount,1)
  assert.equal(invite.contactEmail,'bennie@expo.test')
  assert.match(invite.subject,/^Welcome to KAPT, Bennie/)
  const invitation=(await db.collection('licenseInvitations').doc(inviteIds[0]).get()).data()
  assert.equal(invitation.exhibitionId,organiser)
  assert.equal(invitation.standNumber,'B24')
  assert.deepEqual(invitation.modules,['Prepare','Results'])
  assert.ok(invitation.text.includes('QA Distribution Expo \u00b7 Stand B24'))
  assert.ok(invitation.text.includes('Prepare and Results'))
  assert.ok(invitation.text.includes('http://localhost:3000'))
  assert.ok(invitation.masked.startsWith('KAPT-\u2026-'))
  assert.ok(!invitation.text.includes('KAPT-'))
  assert.equal((await licenses.doc(inviteIds[0]).get()).get('status'),'invited')
  const mails=(await db.collection('licenseMail').where('exhibitionId','==',organiser).get()).docs
  assert.equal(mails.length,1)
  assert.deepEqual(mails[0].get('to'),['bennie@expo.test'])
  assert.equal(mails[0].get('status'),'queued')
  assert.equal(mails[0].get('message').subject,invite.subject)
  assert.ok(!JSON.stringify(mails[0].data()).includes('KAPT-'))

  // A second invitation re-queues and keeps the count; foreign or closed states are refused.
  const again=await inviteLicenseHolder(db,auth,{allocationId:inviteAllocation.id,licenseId:inviteIds[0]})
  assert.equal(again.inviteCount,2)
  assert.equal((await db.collection('licenseMail').where('exhibitionId','==',organiser).get()).size,2)
  await assert.rejects(inviteLicenseHolder(db,{...auth,uid:'someone-else'},{allocationId:inviteAllocation.id,licenseId:inviteIds[0]}),/Allocation unavailable/)
  await assert.rejects(inviteLicenseHolder(db,{...auth,token:{email_verified:false}},{allocationId:inviteAllocation.id,licenseId:inviteIds[0]}),/Authentication required/)
  await licenses.doc(inviteIds[1]).update({status:'revoked'})
  await assignLicense(db,auth,{allocationId:inviteAllocation.id,licenseId:inviteIds[1],exhibitorName:'No One',contactEmail:'no@expo.test'}).catch(()=>{})
  await assert.rejects(inviteLicenseHolder(db,auth,{allocationId:inviteAllocation.id,licenseId:inviteIds[1]}),/License not assigned/)
  console.log('PASS 20.03 invitation queued for owner, re-invite counted, no mail sent and no raw key stored')
}finally{
  const batch=db.batch()
  for(const doc of (await db.collection('moduleAssignments').where('exhibitionId','==',organiser).get()).docs)batch.delete(doc.ref)
  for(const doc of (await db.collection('licenseInvitations').where('exhibitionId','==',organiser).get()).docs)batch.delete(doc.ref)
  for(const doc of (await db.collection('licenseMail').where('exhibitionId','==',organiser).get()).docs)batch.delete(doc.ref)
  for(const collection of [organiser,organiser+'-bulk',organiser+'-invite']){
    for(const doc of (await licenses.where('allocationId','==',collection).get()).docs)batch.delete(doc.ref)
    for(const doc of (await db.collection('moduleAllocations').doc(collection).collection('issuances').get()).docs)batch.delete(doc.ref)
  }
  await batch.delete(event).delete(allocation)
    .delete(db.collection('moduleAllocations').doc(organiser+'-bulk'))
    .delete(db.collection('moduleAllocations').doc(organiser+'-invite')).commit()
  await deleteApp(app)
}
