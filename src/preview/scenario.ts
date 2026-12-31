import {modules, type Module, type Role, destinations} from '../platform/config'
import {day, fromWall, offers, quote, resolveAccess, schedule, wallTime, type LicenseState} from '../platform/access'
export const events=[
  {name:'Nairobi Design Week',venue:'KICC', dates:schedule(Date.parse('2027-04-14T06:00Z'),Date.parse('2027-04-16T14:00Z'),'Africa/Nairobi')},
  {name:'London Trade Expo',venue:'ExCeL', dates:schedule(Date.parse('2027-05-28T08:00Z'),Date.parse('2027-06-04T16:00Z'),'Europe/London')},
]
export const packages:Record<string,readonly Module[]>={
  'Complete Experience':modules,'No license':[],Prepare:['Prepare'],Live:['Live'],Results:['Results'],
  'Prepare + Live':['Prepare','Live'],'Live + Results':['Live','Results'],'Prepare + Results':['Prepare','Results'],
  Upcoming:modules,Expired:modules,Suspended:modules,Unactivated:modules,
}
export const presets=['Four months before','One month before','Seven days before','Tomorrow','Opening day','Day 2','Final day','Just ended','Seven days after','One day left','Expired workspace','Custom']
export const devices={'Fit':0,'Desktop':1440,'Laptop':1280,'Tablet':820,'Mobile Companion':390,'Visitor Mobile':375}
export const dataModes=['Empty account','New exhibitor','Few records','Standard exhibition','Large exhibition','Fully populated','Incomplete profile','Pending payments','Pending activation','Loading','Error','Slow network']
export const defaults={current:false,data:'Standard exhibition',device:'Fit' as keyof typeof devices,event:0,preset:5,custom:'',license:'Complete Experience'}
export function scenario(options:typeof defaults,role:Role){
  const event=events[options.event]??events[0]
  const {opens,closes,prepare,resultsEnd,zone}=event.dates
  const month=new Date(wallTime(opens,zone))
  month.setUTCMonth(month.getUTCMonth()-1)
  const now=[prepare,fromWall(+month,zone),opens-7*day,opens-day,opens,opens+day,closes-3600000,closes,closes+day*7,resultsEnd-day,resultsEnd][options.preset] ??
    (options.custom?fromWall(Date.parse(options.custom+'Z'),zone):opens)
  const owned=packages[options.license]??modules
  const state=options.data==='Pending activation'?'Unactivated':(['Upcoming','Expired','Suspended','Unactivated'].includes(options.license)?options.license:'Active') as LicenseState
  const {phase,access,eventDay}=resolveAccess(event.dates,now,owned,state)
  const active=role!=='Exhibitor'||access===phase
  const pages=active?destinations(role,phase):access==='Review'?['Contacts']:['Access']
  const remaining=offers(event.dates,now,owned)
  return {event,now,access,phase,pages,active,eventDay,remaining,price:owned.length?quote(owned):null,
    clock:new Date(wallTime(now,zone)).toISOString().slice(0,16)}
}