import {FieldValue} from 'firebase-admin/firestore'
import {fingerprint,generateKey,normalizeKey} from './license-keys.mjs'

function check(ok,message) {
  if(!ok) throw Error(message)
}
const id = v=>typeof v==='string' && /^[A-Za-z0-9_-]{1,128}$/.test(v)
const modules = ['Prepare','Live','Results']

// Internal service only. Auth must come from a verified callable context.
// Never use the client-writable legacy batch counters for this transaction.
export async function issueLicenses(db,auth,{allocationId,requestId,quantity}) {
  check(id(auth?.uid) && auth.token?.email_verified===true,'Authentication required')
  check(id(allocationId)&&id(requestId),'Invalid reference')
  check(Number.isSafeInteger(quantity)&&quantity>0&&quantity<=300,'Invalid quantity')
  const allocation=db.collection('moduleAllocations').doc(allocationId)
  const receipt=allocation.collection('issuances').doc(requestId)
  return db.runTransaction(async tx=>{
    const record=(await tx.get(allocation)).data()
    check(record?.organiserUid===auth.uid && id(record.exhibitionId),'Allocation unavailable')
    const event=(await tx.get(db.collection('exhibitions').doc(record.exhibitionId))).data()
    check(event?.organiserUid===auth.uid && ['Upcoming','Preparing','Live'].includes(event.status),'Exhibition unavailable')
    check(record.status==='approved' && id(record.transactionId),'No authorised allocation')
    check(Array.isArray(record.modules)&&record.modules.length>0&&new Set(record.modules).size===record.modules.length&&
      record.modules.every(m=>modules.includes(m)),'Invalid allocation')
    check(!(await tx.get(receipt)).exists,'Request already issued')
    const {purchased,generated}=record
    check(Number.isSafeInteger(purchased)&&Number.isSafeInteger(generated)&&generated>=0&&generated+quantity<=purchased,'Insufficient inventory')
    const count=await tx.get(db.collection('moduleLicenses').where('allocationId','==',allocationId).count())
    check(count.data().count===generated,'Inventory mismatch')
    const createdAt=FieldValue.serverTimestamp()
    const keys=[]
    for(let i=0;i<quantity;i++){
      const key=generateKey()
      const ref=db.collection('moduleLicenses').doc(fingerprint(key))
      tx.create(ref,{allocationId,requestId,exhibitionId:record.exhibitionId,organiserUid:auth.uid,
        masked:'KAPT-…-'+key.slice(-5),modules:record.modules,transactionId:record.transactionId,
        status:'generated',createdAt})
      keys.push(key)
    }
    tx.create(receipt,{quantity,actor:auth.uid,createdAt,transactionId:record.transactionId,modules:record.modules})
    tx.update(allocation,{generated:generated+quantity,updatedAt:createdAt})
    return keys
  })
}

// Derive inventory from issued documents. Fail closed if counters drift.
// Query only this private allocation and never return key material.
export async function inventory(db,auth,allocationId) {
  check(id(auth?.uid)&&auth.token?.email_verified===true&&id(allocationId),'Authentication required')
  return db.runTransaction(async tx=>{
    const ref=db.collection('moduleAllocations').doc(allocationId)
    const record=(await tx.get(ref)).data()
    check(record?.organiserUid===auth.uid&&id(record.exhibitionId),'Allocation unavailable')
    const event=(await tx.get(db.collection('exhibitions').doc(record.exhibitionId))).data()
    check(event?.organiserUid===auth.uid,'Exhibition unavailable')
    const rows=await tx.get(db.collection('moduleLicenses').where('allocationId','==',allocationId)
      .select('status','exhibitionId','organiserUid'))
    const {generated,purchased}=record
    check(Number.isSafeInteger(purchased)&&purchased>=rows.size&&rows.size===generated,'Inventory mismatch')
    const summary={purchased,generated,available:purchased-generated,unassigned:0,assigned:0,activated:0,awaiting:0,unavailable:0}
    for(const row of rows.docs){
      const {status,exhibitionId,organiserUid}=row.data()
      check(exhibitionId===record.exhibitionId&&organiserUid===auth.uid,'Inventory mismatch')
      if(status==='generated')summary.unassigned++
      else if(status==='activated'){summary.assigned++;summary.activated++}
      else if(['assigned','invited','awaiting'].includes(status)){summary.assigned++;summary.awaiting++}
      else summary.unavailable++
    }
    return summary
  },{readOnly:true})
}

const activatable = new Set(['generated','assigned','invited','awaiting'])

function accountMatches(record, auth) {
  const email = String(auth.token?.email ?? '').toLowerCase()
  if (record.assignedUid && record.assignedUid !== auth.uid) return false
  if (record.assignedEmail && String(record.assignedEmail).toLowerCase() !== email) return false
  return true
}

// Shared read checks for validation and redemption. No writes here.
async function checkLicense(read, db, auth, key) {
  const ref = db.collection('moduleLicenses').doc(fingerprint(key))
  const license = (await read(ref)).data()
  if (!license) throw Error('Invalid key')
  if (license.status === 'activated') throw Error('Already activated')
  if (!activatable.has(license.status)) throw Error('License unavailable')
  if (!id(license.allocationId) || !id(license.exhibitionId)) throw Error('License unavailable')
  if (!accountMatches(license, auth)) throw Error('License assigned to another account')
  const allocation = (await read(db.collection('moduleAllocations').doc(license.allocationId))).data()
  if (!allocation || allocation.status !== 'approved' || allocation.exhibitionId !== license.exhibitionId) {
    throw Error('License unavailable')
  }
  const exhibition = (await read(db.collection('exhibitions').doc(license.exhibitionId))).data()
  if (!exhibition || exhibition.status === 'Archived') throw Error('Exhibition unavailable')
  const {modules: owned} = license
  if (!Array.isArray(owned) || !owned.length || new Set(owned).size !== owned.length ||
    !owned.every(m=>modules.includes(m))) throw Error('License unavailable')
  return {fingerprint: ref.id, exhibitionId: license.exhibitionId, allocationId: license.allocationId,
    modules: owned, exhibitionName: exhibition.name || exhibition.title || '', status: license.status}
}

// Validate a pasted activation code without consuming it.
export async function validateLicense(db, auth, {key} = {}) {
  check(id(auth?.uid) && auth.token?.email_verified === true, 'Authentication required')
  const pasted = normalizeKey(key)
  const info = await checkLicense(ref=>ref.get(), db, auth, pasted)
  return {...info, canActivate: true}
}

const entitlementDoc = (db,uid,exhibitionId) => db.collection('accountEntitlements').doc(uid+'__'+exhibitionId)
const ordered = list => modules.filter(m=>list.includes(m))

// Redeem a code once. The transaction re-checks the key, then activates the
// record and creates or extends one account entitlement. A second or concurrent
// attempt for the same code fails. A later code for the same exhibition and
// account adds only the modules that are not owned yet.
export async function redeemLicense(db, auth, {key} = {}) {
  check(id(auth?.uid) && auth.token?.email_verified === true, 'Authentication required')
  const pasted = normalizeKey(key)
  return db.runTransaction(async tx=>{
    const info = await checkLicense(ref=>tx.get(ref), db, auth, pasted)
    const ref = entitlementDoc(db, auth.uid, info.exhibitionId)
    const existing = (await tx.get(ref)).data()
    const now = FieldValue.serverTimestamp()
    const license = db.collection('moduleLicenses').doc(info.fingerprint)
    if (existing) {
      const added = info.modules.filter(m=>!existing.modules.includes(m))
      if (!added.length) throw Error('Modules already active')
      const combined = ordered([...existing.modules, ...added])
      check(existing.accountUid === auth.uid && existing.exhibitionId === info.exhibitionId, 'Entitlement unavailable')
      tx.update(ref, {modules: combined, licenseFingerprints: FieldValue.arrayUnion(info.fingerprint),
        allocationIds: FieldValue.arrayUnion(info.allocationId), updatedAt: now})
      tx.update(license, {status: 'activated', accountUid: auth.uid, entitlementId: ref.id, activatedAt: now})
      return {entitlementId: ref.id, exhibitionId: info.exhibitionId, exhibitionName: info.exhibitionName,
        modules: combined, added: ordered(added), status: 'active'}
    }
    tx.create(ref, {accountUid: auth.uid, exhibitionId: info.exhibitionId,
      modules: ordered(info.modules), licenseFingerprints: [info.fingerprint],
      allocationIds: [info.allocationId], status: 'active', createdAt: now, updatedAt: now})
    tx.update(license, {status: 'activated', accountUid: auth.uid, entitlementId: ref.id, activatedAt: now})
    return {entitlementId: ref.id, exhibitionId: info.exhibitionId, exhibitionName: info.exhibitionName,
      modules: ordered(info.modules), added: ordered(info.modules), status: 'active'}
  })
}

