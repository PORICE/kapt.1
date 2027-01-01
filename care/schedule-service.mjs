// Authoritative exhibition lifecycle service. Internal only.
// Uses the exhibition's official IANA zone and server instants. Blank or
// invalid schedules fail closed and never grant access.

const modules = ['Prepare','Live','Results']
const day = 86_400_000
const check = (ok, message) => { if (!ok) throw Error(message) }
const id = v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(v)

export function validZone(zone) {
  if (typeof zone !== 'string' || !zone || zone.length > 64) return false
  try { new Intl.DateTimeFormat('en', {timeZone: zone}); return true } catch { return false }
}

// Represent a local clock reading as UTC fields, independent of server timezone.
function wallTime(instant, zone) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
    hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(instant)
  const get = name => Number(parts.find(p => p.type === name)?.value)
  return Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'), new Date(instant).getUTCMilliseconds())
}

function fromWall(clock, zone) {
  const offsets = [clock - day, clock + day].map(t => wallTime(t, zone) - t)
  // Earlier instant on repeated times, shift forward through nonexistent times.
  const choices = offsets.map(n => clock - n).sort((a, b) => a - b)
  return choices.find(t => wallTime(t, zone) >= clock) ?? choices[1]
}

function shiftMonths(time, count, zone) {
  const d = new Date(wallTime(time, zone))
  const date = d.getUTCDate()
  d.setUTCMonth(d.getUTCMonth() + count, 1)
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()
  d.setUTCDate(Math.min(last, date))
  return fromWall(d.getTime(), zone)
}

function localDay(date, zone) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof date === 'string' ? date : '')
  check(!!m, 'Invalid exhibition dates')
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3])
  const clock = Date.UTC(y, mo - 1, d)
  const back = new Date(clock)
  check(back.getUTCFullYear() === y && back.getUTCMonth() === mo - 1 && back.getUTCDate() === d, 'Invalid exhibition dates')
  return clock
}

function instant(value) {
  if (value && typeof value.toMillis === 'function') return value.toMillis()
  if (value instanceof Date) return value.getTime()
  if (typeof value === 'number') return value
  if (typeof value === 'string' && value.trim()) return Date.parse(value)
  return NaN
}

export function computeSchedule(opens, closes, zone) {
  check(validZone(zone), 'Invalid time zone')
  check(Number.isFinite(opens) && Number.isFinite(closes) && opens < closes, 'Invalid schedule')
  return {zone, opens, closes, prepare: shiftMonths(opens, -4, zone),
    reviewEnd: Math.max(closes, opens + 7 * day), resultsEnd: shiftMonths(closes, 1, zone)}
}

function assertSchedule(event) {
  check(event && validZone(event.zone) && Number.isFinite(event.opens) && Number.isFinite(event.closes) &&
    Number.isFinite(event.prepare) && Number.isFinite(event.reviewEnd) && Number.isFinite(event.resultsEnd) &&
    event.opens < event.closes, 'Invalid schedule')
}

export function resolveAccess(event, now, owned, state = 'Active') {
  assertSchedule(event)
  check(Number.isFinite(now), 'Missing clock')
  check(Array.isArray(owned), 'Invalid modules')
  const phase = now < event.opens ? 'Prepare' : now < event.closes ? 'Live' : 'Results'
  const review = phase === 'Results' && now < event.reviewEnd && owned.includes('Live') && !owned.includes('Results')
  const expired = now >= event.resultsEnd || state === 'Expired'
  const available = state === 'Active' && !expired && now >= event.prepare
  const access = expired ? 'Expired' : state !== 'Active' ? state :
    available && owned.includes(phase) ? phase : review ? 'Review' :
    owned.some(m => modules.indexOf(m) > modules.indexOf(phase)) || (now < event.prepare && owned.includes('Prepare')) ? 'Upcoming' :
    owned.length ? 'Expired' : 'No license'
  return {phase, access, capture: access === 'Live', reviewOnly: access === 'Review',
    eventDay: phase === 'Live' ? 1 + Math.floor(wallTime(now, event.zone) / day) - Math.floor(wallTime(event.opens, event.zone) / day) : 0}
}

// Read the exhibition schedule from official fields and any audited override.
// Postponements and extensions change startDate or endDate; an override must
// carry authorization, an approver and a reason.
export async function exhibitionSchedule(db, exhibitionId, {now = Date.now()} = {}) {
  check(id(exhibitionId), 'Invalid reference')
  check(Number.isFinite(now), 'Missing clock')
  const exhibition = (await db.collection('exhibitions').doc(exhibitionId).get()).data()
  check(exhibition, 'Exhibition unavailable')
  check(validZone(exhibition.timeZone), 'Invalid time zone')
  let zone = exhibition.timeZone
  let opens = localDay(exhibition.startDate, zone)
  let closes = localDay(exhibition.endDate, zone)
  check(closes >= opens, 'Invalid exhibition dates')
  opens = fromWall(opens, zone)
  closes = fromWall(closes + day, zone)
  let source = 'schedule'
  const override = (await db.collection('exhibitionScheduleOverrides').doc(exhibitionId).get()).data()
  if (override) {
    check(override.authorized === true && typeof override.approvedBy === 'string' && override.approvedBy.trim().length > 0 &&
      typeof override.reason === 'string' && override.reason.trim().length > 0, 'Schedule override not authorised')
    if (override.zone !== undefined) {
      check(validZone(override.zone), 'Invalid time zone')
      zone = override.zone
    }
    opens = instant(override.opens)
    closes = instant(override.closes)
    source = 'override'
  }
  const event = computeSchedule(opens, closes, zone)
  return {...event, exhibitionId, exhibitionName: exhibition.name || exhibition.title || '', source, overridden: !!override, now,
    phase: now < event.opens ? 'Prepare' : now < event.closes ? 'Live' : 'Results'}
}

// Resolve one account's access from its entitlement and the authoritative
// server clock. A side never supplies time to this function.
export async function resolveAccountAccess(db, auth, {exhibitionId, now = Date.now()} = {}) {
  check(id(auth?.uid) && auth.token?.email_verified === true, 'Authentication required')
  check(id(exhibitionId), 'Invalid reference')
  const schedule = await exhibitionSchedule(db, exhibitionId, {now})
  const entitlement = (await db.collection('accountEntitlements').doc(auth.uid + '__' + exhibitionId).get()).data()
  let owned = []
  let state = 'Active'
  if (entitlement) {
    check(entitlement.accountUid === auth.uid && entitlement.exhibitionId === exhibitionId, 'Entitlement unavailable')
    check(Array.isArray(entitlement.modules) && entitlement.modules.every(m => modules.includes(m)), 'Entitlement unavailable')
    owned = modules.filter(m => entitlement.modules.includes(m))
    state = entitlement.status === 'active' ? 'Active' :
      entitlement.status === 'suspended' ? 'Suspended' :
      entitlement.status === 'expired' ? 'Expired' : 'Suspended'
  }
  const access = resolveAccess(schedule, now, owned, state)
  return {exhibitionId, ...access, owned, state, source: schedule.source,
    schedule: {zone: schedule.zone, opens: schedule.opens, closes: schedule.closes,
      prepare: schedule.prepare, reviewEnd: schedule.reviewEnd, resultsEnd: schedule.resultsEnd}}
}

// Guard a workspace action. Expired, suspended and unlicensed workspaces are
// closed, and an optional module must be part of the account entitlement.
export async function requireWorkspaceAccess(db, auth, {exhibitionId, module} = {}) {
  const access = await resolveAccountAccess(db, auth, {exhibitionId})
  check(access.access !== 'Expired', 'Workspace expired')
  check(access.access !== 'Suspended' && access.state === 'Active', 'Workspace unavailable')
  check(access.access !== 'No license', 'No license')
  if (module !== undefined) {
    check(modules.includes(module), 'Invalid module')
    check(access.owned.includes(module), 'Module not licensed')
  }
  return access
}
