import {modules, type Module} from './config.ts'

export const day = 86_400_000
// Represent a local clock reading as UTC fields, independent of browser timezone.
export function wallTime(instant:number, zone:string) {
  const parts = new Intl.DateTimeFormat('en-GB',{
    timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',
    hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit',
  }).formatToParts(instant)
  const get=(name:string)=>Number(parts.find(p=>p.type===name)?.value)
  return Date.UTC(get('year'),get('month')-1,get('day'),get('hour'),get('minute'),get('second'),new Date(instant).getUTCMilliseconds())
}

export function fromWall(clock:number, zone:string) {
  const offsets = [clock-day,clock+day].map(t=>wallTime(t,zone)-t)
  // Earlier instant on repeated times, shift forward through nonexistent times.
  const choices = offsets.map(n=>clock-n).sort((a,b)=>a-b)
  return choices.find(t=>wallTime(t,zone)>=clock) ?? choices[1]
}

function shiftMonths(time:number, count:number, zone:string) {
  const d = new Date(wallTime(time,zone))
  const date = d.getUTCDate()
  d.setUTCMonth(d.getUTCMonth()+count,1)
  const last = new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()
  d.setUTCDate(Math.min(last,date))
  return fromWall(d.getTime(),zone)
}

export function schedule(opens:number, closes:number, zone:string) {
  if(!Number.isFinite(opens)||!Number.isFinite(closes)||opens>=closes) throw Error('Invalid exhibition dates')
  return {zone, opens, closes, prepare:shiftMonths(opens,-4,zone),
    reviewEnd:Math.max(closes,opens+7*day), resultsEnd:shiftMonths(closes,1,zone)}
}
export type Schedule = ReturnType<typeof schedule>

export type LicenseState = 'Active'|'Upcoming'|'Expired'|'Suspended'|'Unactivated'
export function resolveAccess(event:Schedule, now:number, owned:readonly Module[], state:LicenseState='Active') {
  if (!Number.isFinite(now)) throw Error('Missing clock')
  const phase:Module=now<event.opens?'Prepare':now<event.closes?'Live':'Results'
  const review=phase==='Results' && now<event.reviewEnd && owned.includes('Live') && !owned.includes('Results')
  const expired=now>=event.resultsEnd || state==='Expired'
  const available=state==='Active' && !expired && now>=event.prepare
  const access=expired?'Expired':state!=='Active'?state:
    available && owned.includes(phase)?phase:review?'Review':
    owned.some(m=>modules.indexOf(m)>modules.indexOf(phase)) || (now<event.prepare && owned.includes('Prepare'))?'Upcoming':
    owned.length?'Expired':'No license'
  return {phase,access,capture:access==='Live',reviewOnly:access==='Review',
    eventDay:phase==='Live'?1+Math.floor(wallTime(now,event.zone)/day)-Math.floor(wallTime(event.opens,event.zone)/day):0}
}

export const retail = {singleCents:4000,completeCents:10000,commissionPercent:10} as const
export function quote(selection:readonly Module[]) {
  const chosen=modules.filter(m=>selection.includes(m))
  if(!chosen.length || chosen.length!==selection.length) throw Error('Invalid or duplicate module')
  const total=chosen.length===3?retail.completeCents:chosen.length*retail.singleCents
  return {chosen,total,commission:Math.round(total*retail.commissionPercent/100),saving:chosen.length*retail.singleCents-total}
}

export function offers(event:Schedule,now:number,owned:readonly Module[]) {
  const ends=[event.opens,event.closes,event.resultsEnd]
  const starts=[event.prepare,event.opens,event.closes]
  return modules.flatMap((module,i)=>!Number.isFinite(now)||owned.includes(module)||now>=ends[i]?[]:[{
    module,from:Math.max(starts[i],now),until:module==='Live'?event.reviewEnd:ends[i],
  }])
}
