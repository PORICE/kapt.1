import {createHash} from 'node:crypto'
import {FieldValue} from 'firebase-admin/firestore'
import {exhibitionSchedule, resolveAccess} from './schedule-service.mjs'

// Scope transition notices per §7.4 and §20. Internal scheduler only.
// A notice is queued when an account's authorised scope changes between runs.

const modules = ['Prepare', 'Live', 'Results']
const check = (ok, message) => { if (!ok) throw Error(message) }
const id = v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(v)

export function scopeNotice(phase, access, firstName = '') {
  const name = typeof firstName === 'string' ? firstName.trim() : ''
  switch (access) {
    case 'Live':
      return {title: name ? 'Welcome to exhibition day, ' + name + '.' : 'Welcome to exhibition day.',
        description: 'Your stand is now live. Capture leads, run meetings and share your stand QR code.', priority: 'action_required'}
    case 'Results':
      return {title: name ? "That's a wrap, " + name + '!' : "That's a wrap!",
        description: 'Your exhibition results are ready. Review performance, follow up and download records.', priority: 'informational'}
    case 'Review':
      return {title: 'Exhibition closed: review your leads',
        description: 'Capture has closed. Basic contacts remain available during review until access ends.', priority: 'informational'}
    case 'Prepare':
      return {title: 'Your preparation workspace is open',
        description: 'Manage your stand, tasks, budget and required documents before the exhibition opens.', priority: 'informational'}
    case 'Upcoming':
      return {title: 'Your license is scheduled',
        description: 'Your workspace opens when the preparation period begins.', priority: 'informational'}
    case 'Expired':
      return {title: 'Your workspace is now closed',
        description: 'Your exhibition access has ended. You can still activate a license for another exhibition.', priority: 'informational'}
    case 'Suspended':
      return {title: 'Workspace access suspended',
        description: 'Contact your organiser or support to restore access.', priority: 'urgent'}
    default:
      return null
  }
}

// Compare each active entitlement's current scope with its last recorded scope.
// The first run stores a baseline and sends nothing.
export async function queueScopeTransitions(db, {now = Date.now(), exhibitionId, limit = 100} = {}) {
  check(Number.isFinite(now), 'Missing clock')
  check(Number.isInteger(limit) && limit > 0 && limit <= 500, 'Invalid limit')
  if (exhibitionId !== undefined) check(id(exhibitionId), 'Invalid reference')
  const query = exhibitionId
    ? db.collection('accountEntitlements').where('exhibitionId', '==', exhibitionId).limit(limit)
    : db.collection('accountEntitlements').limit(limit)
  const docs = (await query.get()).docs
  const summary = {checked: 0, baselined: 0, queued: 0, skipped: 0, errors: 0}
  for (const doc of docs) {
    const entitlement = doc.data()
    summary.checked++
    const uid = entitlement.accountUid
    const exId = entitlement.exhibitionId
    if (!id(uid) || !id(exId) || !Array.isArray(entitlement.modules) ||
      !entitlement.modules.length || !entitlement.modules.every(m => modules.includes(m)) ||
      entitlement.status !== 'active') {
      summary.skipped++
      continue
    }
    let schedule
    try {
      schedule = await exhibitionSchedule(db, exId, {now})
    } catch {
      summary.errors++
      continue
    }
    const owned = modules.filter(m => entitlement.modules.includes(m))
    const access = resolveAccess(schedule, now, owned, 'Active')
    const key = access.phase + ':' + access.access
    const stateRef = db.collection('workspaceScopeNotices').doc(uid + '__' + exId)
    const result = await db.runTransaction(async tx => {
      const previous = (await tx.get(stateRef)).data()
      if (previous?.key === key) return 'skipped'
      const nowStamp = FieldValue.serverTimestamp()
      if (!previous) {
        tx.set(stateRef, {accountUid: uid, exhibitionId: exId, key, phase: access.phase, access: access.access,
          seq: 0, updatedAt: nowStamp})
        return 'baselined'
      }
      const profile = (await tx.get(db.collection('users').doc(uid))).data()
      const firstName = typeof profile?.displayName === 'string' ? profile.displayName.trim().split(/\s+/)[0] : ''
      const notice = scopeNotice(access.phase, access.access, firstName)
      const seq = (Number.isInteger(previous.seq) ? previous.seq : 0) + 1
      if (!notice) {
        tx.set(stateRef, {accountUid: uid, exhibitionId: exId, key, phase: access.phase, access: access.access,
          seq, updatedAt: nowStamp}, {merge: true})
        return 'skipped'
      }
      const eventId = 'scope-' + createHash('sha256').update(uid + '__' + exId).digest('hex').slice(0, 24) + '-' + seq
      tx.create(db.collection('notificationEvents').doc(eventId), {
        id: eventId, eventKey: eventId, eventType: 'workspace_scope_changed',
        category: 'system', priority: notice.priority, title: notice.title, description: notice.description,
        senderUid: 'kapt', senderName: 'KAPT', role: 'exhibitor',
        exhibitionId: exId, exhibitionName: schedule.exhibitionName,
        entityType: 'exhibition', entityId: exId,
        destination: {role: 'exhibitor', route: 'exhibitor/overview', tab: 'overview', exhibitionId: exId},
        actionStatus: 'none', recipientUids: [uid], createdAt: nowStamp,
      })
      tx.set(stateRef, {accountUid: uid, exhibitionId: exId, key, phase: access.phase, access: access.access,
        seq, lastStage: access.access, notifiedAt: nowStamp, updatedAt: nowStamp}, {merge: true})
      return 'queued'
    })
    summary[result]++
  }
  return summary
}
