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

const emailPattern = /^[^\s/@]+@[^\s/@]+\.[^\s/@]+$/

const retailPrices = Object.freeze({singleCents: 4000, completeCents: 10000, commissionPercent: 10, version: 'retail-2026-1'})

function quotePackage(selection, prices) {
  check(Array.isArray(selection) && selection.length > 0 && selection.length === new Set(selection).size &&
    selection.every(m=>modules.includes(m)), 'Invalid or duplicate module')
  const chosen = modules.filter(m=>selection.includes(m))
  const totalCents = chosen.length === 3 ? prices.completeCents : chosen.length * prices.singleCents
  return {modules: chosen, totalCents, commissionCents: Math.round(totalCents * prices.commissionPercent / 100),
    savingCents: chosen.length * prices.singleCents - totalCents, currency: 'USD',
    price: {singleCents: prices.singleCents, completeCents: prices.completeCents,
      commissionPercent: prices.commissionPercent, version: prices.version}}
}

// Freeze the price of one package selection under a request id. A retry returns
// the stored snapshot, so later price changes cannot alter a quoted purchase.
export async function createPriceSnapshot(db, auth, {exhibitionId, modules: selection, requestId, prices = retailPrices} = {}) {
  check(id(auth?.uid) && auth.token?.email_verified === true, 'Authentication required')
  check(id(exhibitionId) && id(requestId), 'Invalid reference')
  check(prices && [prices.singleCents,prices.completeCents].every(v=>Number.isSafeInteger(v) && v > 0) &&
    Number.isSafeInteger(prices.commissionPercent) && prices.commissionPercent >= 0 && prices.commissionPercent <= 100 &&
    typeof prices.version === 'string' && prices.version.length > 0, 'Invalid prices')
  const quoted = quotePackage(selection, prices)
  return db.runTransaction(async tx=>{
    const exhibition = (await tx.get(db.collection('exhibitions').doc(exhibitionId))).data()
    check(exhibition && exhibition.status !== 'Archived', 'Exhibition unavailable')
    const ref = db.collection('priceSnapshots').doc(requestId)
    const existing = (await tx.get(ref)).data()
    if (existing) {
      const same = existing.accountUid === auth.uid && existing.exhibitionId === exhibitionId &&
        JSON.stringify(existing.modules) === JSON.stringify(quoted.modules)
      check(same, 'Request already used')
      return {snapshotId: ref.id, exhibitionId: existing.exhibitionId, modules: existing.modules,
        currency: existing.currency, price: existing.price, status: existing.status}
    }
    const now = FieldValue.serverTimestamp()
    const record = {accountUid: auth.uid, exhibitionId, modules: quoted.modules, currency: quoted.currency,
      price: {...quoted.price, totalCents: quoted.totalCents, commissionCents: quoted.commissionCents,
        savingCents: quoted.savingCents}, status: 'quoted', createdAt: now}
    tx.create(ref, record)
    return {snapshotId: ref.id, exhibitionId, modules: quoted.modules, currency: record.currency,
      price: record.price, status: 'quoted'}
  })
}

// Assign one generated key to an exhibitor. Only the organiser who owns the
// allocation may assign, and one exhibitor email can hold one license per exhibition.
export async function assignLicense(db, auth, {allocationId,licenseId,exhibitorName,contactEmail,standNumber} = {}) {
  check(id(auth?.uid) && auth.token?.email_verified === true, 'Authentication required')
  check(id(allocationId) && id(licenseId), 'Invalid reference')
  check(typeof exhibitorName === 'string' && exhibitorName.trim().length >= 2 && exhibitorName.trim().length <= 120, 'Invalid exhibitor name')
  const email = typeof contactEmail === 'string' ? contactEmail.trim().toLowerCase() : ''
  check(email.length <= 254 && emailPattern.test(email), 'Invalid contact email')
  const stand = standNumber === undefined || standNumber === null ? '' : typeof standNumber === 'string' ? standNumber.trim() : null
  check(stand !== null && stand.length <= 32, 'Invalid stand number')
  return db.runTransaction(async tx=>{
    const allocation = db.collection('moduleAllocations').doc(allocationId)
    const record = (await tx.get(allocation)).data()
    check(record?.organiserUid === auth.uid && record.status === 'approved','Allocation unavailable')
    const licenseRef = db.collection('moduleLicenses').doc(licenseId)
    const license = (await tx.get(licenseRef)).data()
    check(license && license.allocationId === allocationId,'License unavailable')
    check(license.status === 'generated','License not available')
    const holder = db.collection('moduleAssignments').doc(license.exhibitionId+'__'+email)
    const existing = (await tx.get(holder)).data()
    check(!existing || existing.licenseFingerprint === licenseId,'Exhibitor already assigned')
    const now = FieldValue.serverTimestamp()
    const name = exhibitorName.trim()
    if (!existing) tx.create(holder, {exhibitionId: license.exhibitionId, allocationId,
      licenseFingerprint: licenseId, exhibitorName: name, contactEmail: email, standNumber: stand,
      status: 'assigned', createdAt: now})
    else tx.update(holder, {exhibitorName: name, standNumber: stand, allocationId, updatedAt: now})
    tx.update(licenseRef, {status: 'assigned', assignedName: name, assignedEmail: email,
      standNumber: stand, assignedAt: now})
    return {licenseFingerprint: licenseId, masked: license.masked, exhibitionId: license.exhibitionId,
      modules: license.modules, exhibitorName: name, contactEmail: email, standNumber: stand, status: 'assigned'}
  })
}

const csvColumns = {exhibitorname:'exhibitorName',name:'exhibitorName',exhibitor:'exhibitorName',
  contactemail:'contactEmail',email:'contactEmail',standnumber:'standNumber',stand:'standNumber'}
const rowErrors = {'Invalid exhibitor name':'invalid_name','Invalid contact email':'invalid_email',
  'Invalid stand number':'invalid_stand','Exhibitor already assigned':'duplicate','License not available':'no_inventory'}

function splitCsvLine(line) {
  const cells = []
  let cur = '', quoted = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (quoted) {
      if (ch === '"' && line[i+1] === '"') { cur += '"'; i++ }
      else if (ch === '"') quoted = false
      else cur += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') { cells.push(cur); cur = '' }
    else cur += ch
  }
  cells.push(cur)
  return cells.map(c=>c.trim())
}

// Read a CSV import with a header row. Rows with the wrong field count are
// reported with their line number and do not hide the remaining rows.
export function parseExhibitorRows(text) {
  check(typeof text === 'string', 'Invalid template')
  const lines = text.replace(/^\uFEFF/,'').split(/\r?\n/).map(l=>l.trim()).filter(Boolean)
  if (!lines.length) throw Error('Invalid template')
  const header = splitCsvLine(lines[0]).map(h=>h.toLowerCase().replace(/[^a-z]/g,''))
  const columns = header.map(h=>csvColumns[h] ?? null)
  if (!columns.includes('exhibitorName') || !columns.includes('contactEmail')) throw Error('Invalid template')
  const rows = [], errors = []
  lines.slice(1).forEach((line, i) => {
    const row = i + 2
    const cells = splitCsvLine(line)
    if (cells.length !== header.length) {
      errors.push({row, code: 'invalid_row', message: 'Row has '+cells.length+' fields, expected '+header.length})
      return
    }
    const record = {row}
    columns.forEach((key, c) => { if (key) record[key] = cells[c] })
    rows.push(record)
  })
  return {rows, errors}
}

// Assign each valid row. Invalid or duplicate rows are reported and the rest
// still go through, so an organiser does not restart the import for one bad row.
export async function assignLicenseBulk(db, auth, {allocationId, rows} = {}) {
  check(id(auth?.uid) && auth.token?.email_verified === true, 'Authentication required')
  check(id(allocationId), 'Invalid reference')
  check(Array.isArray(rows) && rows.length > 0 && rows.length <= 300, 'Invalid rows')
  const allocation = (await db.collection('moduleAllocations').doc(allocationId).get()).data()
  check(allocation?.organiserUid === auth.uid && allocation.status === 'approved', 'Allocation unavailable')
  const candidates = (await db.collection('moduleLicenses').where('allocationId','==',allocationId).get())
    .docs.filter(d=>d.get('status')==='generated').map(d=>d.id)
  const assigned = [], errors = []
  let next = 0
  for (const [index, row] of rows.entries()) {
    const rowNumber = row?.row ?? index + 1
    const email = typeof row?.contactEmail === 'string' ? row.contactEmail.trim().toLowerCase() : ''
    for (;;) {
      if (next >= candidates.length) {
        errors.push({row: rowNumber, contactEmail: email, code: 'no_inventory', message: 'License not available'})
        break
      }
      try {
        const result = await assignLicense(db, auth, {allocationId, licenseId: candidates[next],
          exhibitorName: row?.exhibitorName, contactEmail: row?.contactEmail, standNumber: row?.standNumber})
        assigned.push({row: rowNumber, contactEmail: result.contactEmail, licenseFingerprint: result.licenseFingerprint,
          masked: result.masked, status: 'assigned'})
        next++
        break
      } catch (error) {
        if (error.message === 'License not available' || error.message === 'License unavailable') { next++; continue }
        errors.push({row: rowNumber, contactEmail: email, code: rowErrors[error.message] ?? 'unavailable', message: error.message})
        break
      }
    }
  }
  return {assigned, errors, summary: {total: rows.length, assigned: assigned.length, failed: errors.length}}
}

// Queue the organiser invitation for an assigned license. No external message
// is sent here and the raw code never enters the invitation or the queue.
export async function inviteLicenseHolder(db, auth, {allocationId, licenseId, origin} = {}) {
  check(id(auth?.uid) && auth.token?.email_verified === true, 'Authentication required')
  check(id(allocationId) && id(licenseId), 'Invalid reference')
  const site = typeof origin === 'string' && /^https?:\/\/[^\s]+$/.test(origin) ? origin.replace(/\/$/, '') : ''
  return db.runTransaction(async tx=>{
    const allocation = (await tx.get(db.collection('moduleAllocations').doc(allocationId))).data()
    check(allocation?.organiserUid === auth.uid && allocation.status === 'approved', 'Allocation unavailable')
    const licenseRef = db.collection('moduleLicenses').doc(licenseId)
    const license = (await tx.get(licenseRef)).data()
    check(license && license.allocationId === allocationId, 'License unavailable')
    check(['assigned','invited'].includes(license.status), 'License not assigned')
    check(typeof license.assignedName === 'string' && typeof license.assignedEmail === 'string', 'License not assigned')
    check(id(license.exhibitionId), 'License unavailable')
    const exhibition = (await tx.get(db.collection('exhibitions').doc(license.exhibitionId))).data()
    check(exhibition && exhibition.status !== 'Archived', 'Exhibition unavailable')
    const invitationRef = db.collection('licenseInvitations').doc(licenseId)
    const previous = (await tx.get(invitationRef)).data()
    const now = FieldValue.serverTimestamp()
    const exhibitionName = exhibition.name || exhibition.title || 'Your exhibition'
    const stand = license.standNumber ? ' \u00b7 Stand '+license.standNumber : ''
    const subject = 'Welcome to KAPT, '+license.assignedName.split(' ')[0]+' \u2014 '+exhibitionName
    const text = 'Welcome to KAPT, '+license.assignedName+'! Your exhibition workspace is ready. '
      + exhibitionName + stand + '. Your license includes ' + ordered(license.modules).join(' and ') + '. '
      + 'Activate your workspace with the activation code from your organiser.'
      + (site ? ' Open '+site : '')
    const inviteCount = (previous?.inviteCount ?? 0) + 1
    if (previous) tx.update(invitationRef, {exhibitorName: license.assignedName, contactEmail: license.assignedEmail,
      standNumber: license.standNumber || '', modules: license.modules, masked: license.masked,
      subject, text, inviteCount, updatedAt: now})
    else tx.create(invitationRef, {licenseFingerprint: licenseId, exhibitionId: license.exhibitionId, allocationId,
      exhibitorName: license.assignedName, contactEmail: license.assignedEmail, standNumber: license.standNumber || '',
      modules: license.modules, masked: license.masked, status: 'queued', subject, text,
      inviteCount, invitedBy: auth.uid, createdAt: now, updatedAt: now})
    tx.create(db.collection('licenseMail').doc(), {invitationId: invitationRef.id, exhibitionId: license.exhibitionId,
      to: [license.assignedEmail], message: {subject, text}, status: 'queued', createdAt: now})
    tx.update(licenseRef, {status: 'invited', invitedAt: now})
    return {invitationId: invitationRef.id, contactEmail: license.assignedEmail, masked: license.masked,
      modules: ordered(license.modules), subject, status: 'queued', inviteCount}
  })
}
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

