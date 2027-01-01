import {createHash} from 'node:crypto'
import {FieldValue} from 'firebase-admin/firestore'
import {exhibitionSchedule} from './schedule-service.mjs'

// Closure reminders for Results customers per §19.5. Internal scheduler only.
// A reminder is queued once per stage. Download reminders are suppressed when
// the account has already completed its downloads.

const day = 86_400_000
const check = (ok, message) => { if (!ok) throw Error(message) }
const id = v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(v)
const results = new Set(['results_welcome', 'review_records', 'outstanding_downloads', 'upcoming_closure', 'final_reminder', 'workspace_closed'])
const stageOrder = ['results_welcome', 'review_records', 'outstanding_downloads', 'upcoming_closure', 'final_reminder', 'workspace_closed']

function closureDate(schedule) {
  return new Intl.DateTimeFormat('en-GB', {timeZone: schedule.zone, day: 'numeric', month: 'long', year: 'numeric'})
    .format(new Date(schedule.resultsEnd))
}

export function closureReminderStage(schedule, now, downloadsCompleted = false) {
  check(schedule && Number.isFinite(schedule.opens) && Number.isFinite(schedule.closes) &&
    Number.isFinite(schedule.resultsEnd) && schedule.opens < schedule.closes && schedule.closes <= schedule.resultsEnd, 'Invalid schedule')
  check(Number.isFinite(now), 'Missing clock')
  if (now < schedule.closes) return null
  const remaining = schedule.resultsEnd - now
  const date = closureDate(schedule)
  if (remaining <= 0) return {stage: 'workspace_closed', priority: 'informational', actionStatus: 'none',
    title: 'Workspace closed', description: 'Your exhibition workspace is now archived. You can still activate a license for another exhibition.', suppressed: false}
  if (remaining <= day) return {stage: 'final_reminder', priority: 'urgent', actionStatus: 'pending',
    title: 'Final reminder: workspace closes in 24 hours', description: 'Download your reports and records now. Access closes on ' + date + '.', suppressed: downloadsCompleted}
  if (remaining <= 3 * day) return {stage: 'upcoming_closure', priority: 'action_required', actionStatus: 'pending',
    title: 'Workspace closes in 3 days', description: 'Review your records and finish downloads before access closes on ' + date + '.', suppressed: false}
  if (remaining <= 7 * day) return {stage: 'outstanding_downloads', priority: 'action_required', actionStatus: 'pending',
    title: '7 days left for outstanding downloads', description: 'Download your reports and records before access closes on ' + date + '.', suppressed: downloadsCompleted}
  if (remaining <= 14 * day) return {stage: 'review_records', priority: 'informational', actionStatus: 'pending',
    title: '14 days left to review records', description: 'Check your exhibition results before access closes on ' + date + '.', suppressed: false}
  return {stage: 'results_welcome', priority: 'informational', actionStatus: 'pending',
    title: 'Your exhibition results are ready', description: 'Review your results and download your records before access closes on ' + date + '.', suppressed: false}
}

// Record that an account finished its downloads. Later download reminders are
// suppressed for this exhibition.
export async function markDownloadsComplete(db, auth, {exhibitionId} = {}) {
  check(id(auth?.uid) && auth.token?.email_verified === true, 'Authentication required')
  check(id(exhibitionId), 'Invalid reference')
  return db.runTransaction(async tx => {
    const entitlement = (await tx.get(db.collection('accountEntitlements').doc(auth.uid + '__' + exhibitionId))).data()
    check(entitlement && entitlement.accountUid === auth.uid && entitlement.exhibitionId === exhibitionId, 'Entitlement unavailable')
    const ref = db.collection('downloadRecords').doc(auth.uid + '__' + exhibitionId)
    const existing = (await tx.get(ref)).data()
    const now = FieldValue.serverTimestamp()
    if (existing?.completedAt) return {exhibitionId, completed: true}
    tx.set(ref, {accountUid: auth.uid, exhibitionId, completedAt: now, updatedAt: now})
    return {exhibitionId, completed: true}
  })
}

// Queue due reminders for active Results entitlements. Trusted scheduler input
// only; the clock defaults to server time and no client value is accepted.
export async function queueClosureReminders(db, {now = Date.now(), exhibitionId, limit = 100} = {}) {
  check(Number.isFinite(now), 'Missing clock')
  check(Number.isInteger(limit) && limit > 0 && limit <= 500, 'Invalid limit')
  if (exhibitionId !== undefined) check(id(exhibitionId), 'Invalid reference')
  const query = exhibitionId
    ? db.collection('accountEntitlements').where('exhibitionId', '==', exhibitionId).limit(limit)
    : db.collection('accountEntitlements').limit(limit)
  const docs = (await query.get()).docs
  const summary = {checked: 0, queued: 0, suppressed: 0, skipped: 0, errors: 0}
  for (const doc of docs) {
    const entitlement = doc.data()
    summary.checked++
    const uid = entitlement.accountUid
    const exId = entitlement.exhibitionId
    if (entitlement.status !== 'active' || !Array.isArray(entitlement.modules) ||
      !entitlement.modules.includes('Results') || !id(uid) || !id(exId)) {
      summary.skipped++
      continue
    }
    let schedule
    try {
      schedule = await exhibitionSchedule(db, exId, {now})
    } catch {
      // Blank or invalid schedules never queue a reminder.
      summary.errors++
      continue
    }
    const downloads = (await db.collection('downloadRecords').doc(uid + '__' + exId).get()).data()
    const due = closureReminderStage(schedule, now, Boolean(downloads?.completedAt))
    if (!due || !results.has(due.stage)) {
      summary.skipped++
      continue
    }
    const index = stageOrder.indexOf(due.stage)
    const reminderRef = db.collection('workspaceClosureReminders').doc(uid + '__' + exId)
    const result = await db.runTransaction(async tx => {
      const previous = (await tx.get(reminderRef)).data()
      if (Number.isInteger(previous?.stageIndex) && index <= previous.stageIndex) return 'skipped'
      const nowStamp = FieldValue.serverTimestamp()
      if (due.suppressed) {
        tx.set(reminderRef, {accountUid: uid, exhibitionId: exId, lastStage: due.stage, stageIndex: index,
          suppressed: true, updatedAt: nowStamp}, {merge: true})
        return 'suppressed'
      }
      const eventId = 'closure-' + due.stage + '-' +
        createHash('sha256').update(uid + '__' + exId).digest('hex').slice(0, 32)
      tx.create(db.collection('notificationEvents').doc(eventId), {
        id: eventId, eventKey: eventId, eventType: 'workspace_closure_reminder',
        category: 'reports', priority: due.priority, title: due.title, description: due.description,
        senderUid: 'kapt', senderName: 'KAPT', role: 'exhibitor',
        exhibitionId: exId, exhibitionName: schedule.exhibitionName,
        entityType: 'exhibition', entityId: exId,
        destination: {role: 'exhibitor', route: 'exhibitor/reports', tab: 'reports', exhibitionId: exId},
        actionStatus: due.actionStatus, recipientUids: [uid], createdAt: nowStamp,
      })
      tx.set(reminderRef, {accountUid: uid, exhibitionId: exId, lastStage: due.stage, stageIndex: index,
        suppressed: false, notifiedAt: nowStamp, updatedAt: nowStamp}, {merge: true})
      return 'queued'
    })
    if (result === 'queued') summary.queued++
    else if (result === 'suppressed') summary.suppressed++
    else summary.skipped++
  }
  return summary
}
