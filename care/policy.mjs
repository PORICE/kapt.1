export const targets = {Critical:[5,30],High:[15,120],Normal:[60,480],Low:[240,1440]}
export const units = {Critical:5,High:3,Normal:2,Low:1}
export const weights = [40,25,15,10,10]
export const closed = t => ['Resolved','Closed'].includes(t.status)
export const load = t => closed(t) ? 0 : units[t.priority] * (t.status==='Waiting for customer' ? .25 : t.status==='Waiting for internal assistance' ? .5 : 1)
export const active = a => a?.state==='Active'
export const canHandle = (a,t) => active(a)
  && (!t.eventId || a.allEvents || a.events.includes(t.eventId))
  && (a.categories.includes(t.category) || a.categories.includes('*'))
  && (!t.language || a.languages.includes(t.language))
  && (t.priority!=='Critical' || a.critical)
  && (!t.financial || a.finance)
export const canRead = (a,t) => a?.admin || (canHandle(a,t) && (a.role==='Manager' || t.agent===a.uid))
export const isOnline = (a,now) => active(a) && a.presence==='Available' && now-a.seen<120000
export function onShift(a,now) {
  const time=new Intl.DateTimeFormat('en-GB',{timeZone:a.zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(now)
  if(a.days){
    const days=['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
    const day=new Intl.DateTimeFormat('en-US',{timeZone:a.zone,weekday:'short'}).format(now)
    const overnight=a.start>a.end&&time<a.end
    if(!a.days.includes(overnight?days[(days.indexOf(day)+6)%7]:day))return false
  }
  return a.start===a.end || (a.start<a.end ? time>=a.start && time<a.end : time>=a.start || time<a.end)
}
export function urgency(t,now) {
  if (!t.eventId) return 0
  const h=(t.opens-now)/3600000
  if (h<=0 && now<t.ends) return 30
  if (t.setup<=now && now<t.opens || t.ends<=now && now<t.teardown) return 25
  if (h<=0) return now-t.ends<=432000000 ? 12 : 0
  return h<=24?28:h<=72?22:h<=168?15:h<=720?8:3
}
export function prioritize(t,now,policy=targets) {
  const wait=t.originalDue ? Math.min(10,Math.floor(10*((t.responded||now)-t.created)/(t.originalDue-t.created))) : 0
  const score=t.severity+urgency(t,now)+t.impact+wait
  const next=score>=80?'Critical':score>=60?'High':score>=35?'Normal':'Low'
  if (!t.priority || units[next]>units[t.priority]) t.priority=next
  const [reply,resolve]=policy[t.priority]
  t.originalDue??=t.created+reply*60000
  t.replyDue=Math.min(t.replyDue??Infinity,t.created+reply*60000)
  t.resolveDue=Math.min(t.resolveDue??Infinity,t.created+resolve*60000)
  t.score=score
  const pct=100*(now-t.created)/((t.responded?t.resolveDue:t.replyDue)-t.created)
  t.threshold=[150,100,90,75,50].find(x=>pct>=x)??0
  if(t.priority==='Critical'||t.threshold>=100)t.escalated=true
  return t
}
export function choose(t,team,open,now,coeff=weights) {
  const ranked=[]
  for(const a of team){
    if(!canHandle(a,t)||!isOnline(a,now)||!onShift(a,now))continue
    const used=open.filter(x=>x.id!==t.id && x.agent===a.uid).reduce((sum,x)=>sum+load(x),0)
    if(used+load(t)>a.capacity)continue
    const factors=[100*(1-used/a.capacity),a.categories[0]===t.category?100:a.categories.includes(t.category)?70:40,
      a.events.includes(t.eventId)?100:a.history?.includes(t.eventId)?70:40,
      a.last?Math.min(100,(now-a.last)/18000):100,
      t.past?.includes(a.uid)?100:a.customers?.includes(t.owner)?70:0]
    ranked.push({a,score:factors.reduce((v,x,i)=>v+x*coeff[i],0),used})
  }
  return ranked.sort((x,y)=>y.score-x.score||x.used-y.used||(x.a.last||0)-(y.a.last||0)||x.a.uid.localeCompare(y.a.uid))[0]?.a
}
export function route(t,team,open,now,coeff,force) {
  const current=team.find(a=>a.uid===t.agent)
  if(t.agent && !force && canHandle(current,t))return
  const next=choose(t,force?team.filter(a=>a.uid===force):team,open,now,coeff)
  if(force && !next)throw Error('Employee unavailable or outside permitted scope')
  t.agent=next?.uid??''
  t.assignee=next?.name??''
  if(next){
    next.last=now
    const remember=(list,id)=>[...new Set([id,...(list||[])].filter(Boolean))].slice(0,60)
    next.history=remember(next.history,t.eventId)
    next.customers=remember(next.customers,t.owner)
    t.past=remember(t.past,next.uid)
  }
  if(['New','Assigned'].includes(t.status))t.status=next?'Assigned':'New'
}
