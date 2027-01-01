import {exhibitionSchedule} from './schedule-service.mjs'

export const modules = ['Prepare', 'Live', 'Results']
export const check = (ok, message) => { if (!ok) throw Error(message) }
export const id = v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(v)

// Shared scan for internal scheduler services. Reads entitlements, checks the
// caller's eligibility rule and resolves each authoritative exhibition schedule.
// Invalid identifiers or schedules are skipped and counted, never guessed.
export async function scanEntitlements(db, {now = Date.now(), exhibitionId, limit = 100} = {}, eligible, visit) {
  check(Number.isFinite(now), 'Missing clock')
  check(Number.isInteger(limit) && limit > 0 && limit <= 500, 'Invalid limit')
  if (exhibitionId !== undefined) check(id(exhibitionId), 'Invalid reference')
  const query = exhibitionId
    ? db.collection('accountEntitlements').where('exhibitionId', '==', exhibitionId).limit(limit)
    : db.collection('accountEntitlements').limit(limit)
  const docs = (await query.get()).docs
  const summary = {checked: 0, skipped: 0, errors: 0}
  for (const doc of docs) {
    const entitlement = doc.data()
    summary.checked++
    const uid = entitlement.accountUid
    const exId = entitlement.exhibitionId
    if (!id(uid) || !id(exId) || !eligible(entitlement)) {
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
    await visit(entitlement, schedule)
  }
  return summary
}
