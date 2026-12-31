const countries:Record<string,string> = {
  kenya:'Africa/Nairobi', uganda:'Africa/Kampala', tanzania:'Africa/Dar_es_Salaam', rwanda:'Africa/Kigali',
  nigeria:'Africa/Lagos', ghana:'Africa/Accra', 'south africa':'Africa/Johannesburg', ethiopia:'Africa/Addis_Ababa',
  egypt:'Africa/Cairo', morocco:'Africa/Casablanca', india:'Asia/Kolkata', uae:'Asia/Dubai',
  'united arab emirates':'Asia/Dubai', 'saudi arabia':'Asia/Riyadh', qatar:'Asia/Qatar', jordan:'Asia/Amman',
  'united kingdom':'Europe/London', uk:'Europe/London', germany:'Europe/Berlin', singapore:'Asia/Singapore'
}
export const zones = Intl.supportedValuesOf('timeZone').concat('UTC')
export function venueZone(event?: {timeZone?:string;country?:string;city?:string}|null) {
  if(event?.timeZone) {
    try { new Intl.DateTimeFormat('en',{timeZone:event.timeZone}); return event.timeZone } catch { return '' }
  }
  return countries[event?.country?.trim().toLowerCase() ?? ''] ||
    zones.find(z=>z.split('/').pop()?.replaceAll('_',' ').toLowerCase()===event?.city?.trim().toLowerCase()) || ''
}

// Resolve a venue wall clock against offsets on both sides of a possible DST change.
// Zero matches is a skipped time, two matches an ambiguous one. Neither can be safely booked.
const formats = new Map<string,Intl.DateTimeFormat>()
export function slotInstant(day:string, time:string, zone:string) {
  if (!zone || !/^\d{4}-\d\d-\d\d$/.test(day) || !/^([01]?\d|2[0-3]):[0-5]\d$/.test(time)) return null
  const wall = Date.parse(day+'T'+time.padStart(5,'0')+':00Z')
  if (!Number.isFinite(wall)) return null
  let fmt = formats.get(zone)
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
    formats.set(zone,fmt)
  }
  function local(ms:number) {
    const parts = Object.fromEntries(fmt!.formatToParts(ms).map(p=>[p.type,Number(p.value)]))
    return Date.UTC(parts.year,parts.month-1,parts.day,parts.hour,parts.minute)
  }
  const matches = new Set<number>()
  for (const probe of [wall-86400000,wall,wall+86400000]) {
    const ms = wall - (local(probe)-probe)
    if (local(ms)===wall) matches.add(ms)
  }
  return matches.size===1 ? new Date([...matches][0]) : null
}
export function bookingInstant(day:string,time:string,zone:string) {
  const date = slotInstant(day,time,zone)
  if(!date) throw new Error('Confirm the venue time zone or choose another time. This slot has no unique local time.')
  return date.toISOString()
}

export function venueDay(zone:string,now=new Date()) {
  return new Intl.DateTimeFormat('sv-SE',{timeZone:zone||'UTC',year:'numeric',month:'2-digit',day:'2-digit'}).format(now)
}

export function openingCountdown(today:string,start?:string) {
  if(!start||!/^\d{4}-\d{2}-\d{2}$/.test(start))return ''
  const days=(Date.parse(start)-Date.parse(today))/86400000
  if(!Number.isFinite(days)||days<0||new Date(start).toISOString().slice(0,10)!==start)return ''
  return days===0?'Opens today':days===1?'Opens tomorrow':days+' days until opening'
}
