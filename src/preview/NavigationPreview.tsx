import {useLayoutEffect,useRef,useState,type ReactNode} from 'react'
import {Bell,Check,ChevronDown,ChevronsUpDown,CircleHelp,Menu,Search,X,ArrowUpRight,Settings,UserRound,Mail,Users} from 'lucide-react'
import {adminPages} from '../components/careNavigation'
import {salesPages} from '../components/salesNav'
import {DropdownMenu,Popover} from 'radix-ui'
import portrait from '../assets/images/avatar_ayesha_khan_1797893693507.jpg'

// Keep role samples independent of authenticated shells and their data providers.
const agent=['Overview','My tickets','Live inbox','Ticket queue','Priority','Pending','Escalations','Resolved','Exhibitions','Knowledge base','Saved replies','Team','Performance','Notifications','Settings']
const menus={
 'Super Admin':['Overview','Exhibitions','Accounts','Marketplace','Licences','Support','Tenant','Requests','Exclusives','Commissions','Emails','Launch','Audit'],
 Organiser:['Overview','Exhibitions','Invitations','Licences','Analytics','Branding','Announcements'],
 Exhibitor:['Overview','Leads','Checklist','Budget','Exclusives','Orders','Stand builders','Reports','Team','Documents','Announcements'],
 Partner:['Overview','Stand briefs','Stand quotations','Service quote requests','Projects','Commissions','Announcements','Profile'],
 'Sales agent':['Home','Clients','Register','Earnings','Profile'],
 'Sales lead':['Team performance'],
 'Sales admin':salesPages,
 'Care manager':[...agent.filter(p=>p!=='Ticket queue'),'All tickets','Live queue','Satisfaction','Incidents'],
 'Care agent':agent,
 'Care admin':[...adminPages,'Notifications'],
 Visitor:['Visitor details'],
 'Short menu':['Overview','Exhibitions','Leads']
}
export type PreviewRole=keyof typeof menus
const roleNames=(Object.keys(menus) as PreviewRole[]).filter(r=>r!=='Short menu')
const displayRole=(r:string)=>r.replace(/^Care /,'Customer Care ')
const groups:Record<string,string[]>={
 Workspace:['Overview','Exhibitions','Accounts','Tenant','Requests','Leads','Team','Departments','Shifts'],
 'Ticket management':['My tickets','Live inbox','All tickets','Live queue','Ticket queue','Priority','Pending','Escalations','Resolved','Incidents'],
 Commercial:['Marketplace','Licences','Exclusives','Commissions','Stand briefs','Stand quotations','Service quote requests','Orders','Budget','Transactions','Cash reconciliation','Payout requests','Earnings'],
 Resources:['Support','Knowledge base','Saved replies','Emails','Documents','Announcements'],
 Reporting:['Performance','Satisfaction','Audit','Activity logs','Analytics','Reports','Sales reports','Sales leaderboard','Team performance'],
 Preparation:['Checklist','Stand builders','Invitations','Projects','Exhibitions & maps'],
 Sales:['Home','Sales overview','Sales agents','Sales teams','Direct exhibitors','Exhibition assignments','Sales targets','Discounts & promotions','Clients','Register']
}
function groupFor(page:string){
 return Object.keys(groups).find(g=>groups[g].includes(page))??'Administration'
}

type SwitchProps={previewRole:PreviewRole,onRole:(r:PreviewRole)=>void}
type HeaderProps=SwitchProps & {items:string[],active:string,choose:(p:string)=>void,role:string,unread:number,read:()=>void,extras?:ReactNode}

export function PreviewHeader({items,active,choose,role,unread,read,extras,previewRole,onRole}:HeaderProps){
 const track=useRef<HTMLDivElement>(null)
 const measure=useRef<HTMLDivElement>(null)
 const utilities=useRef<HTMLDivElement>(null)
 const [limit,setLimit]=useState(0)
 const [panel,setPanel]=useState('')
 const [query,search]=useState('')
 const [account,showAccount]=useState(false)
 const [switching,setSwitching]=useState(false)
 const [history]=useState(unread>0)
 const system=role==='Design System 2'
 const pages=items.join('|')
 useLayoutEffect(()=>{
  const el=track.current!
  const probe=measure.current!
  function fit(){
   const widths=Array.from(probe.children,c=>Math.ceil(c.getBoundingClientRect().width))
   const more=widths.pop()!+32
   const space=el.clientWidth-12
   if(widths.reduce((a,b)=>a+b,0)<=space){setLimit(widths.length);return}
   let n=0,used=more
   // Reserve room for the widest active destination so switching never wraps.
   while(n<widths.length && used+Math.max(...widths.slice(n))<=space)used+=widths[n++]
   setLimit(n)
  }
  const observer=new ResizeObserver(fit)
  observer.observe(el)
  observer.observe(probe)
  fit()
  return ()=>observer.disconnect()
 },[pages])
 const visible=items.slice(0,limit)
 if(limit&&items.includes(active)&&!visible.includes(active))visible[limit-1]=active
 const hidden=items.filter(p=>!visible.includes(p))
 const matches=query.trim()?items.filter(p=>p.toLowerCase().includes(query.trim().toLowerCase())):hidden
 const destination=['Requests','My tickets','All tickets','Directory','Leads','Invitations','Service quote requests','Clients','Transactions'].find(p=>items.includes(p))??items[0]
 function open(title:string){
  search('')
  showAccount(false)
  setSwitching(false)
  setPanel(title)
 }
 function markRead(){
  read()
 }
 function visit(p:string){
  setPanel('')
  if(p===destination)markRead()
  if(p==='Notifications'){open('Notifications');return}
  choose(p)
 }
 const showMore=hidden.length>0
 return <div className="preview-head">
  <div className="head-row">
   <span className="brand">kapt.</span>
   <div className="track" ref={track}>
    <div className="measure" aria-hidden="true" ref={measure}>{items.map(p=><span key={p}>{p}</span>)}<span>More <ChevronDown size={16}/></span></div>
    <div role="navigation" aria-label={role+' pages'} className="capsule">
     {visible.map(p=><button key={p} aria-current={active===p?'page':undefined} className={active===p?'dark':''} onClick={()=>visit(p)}>{p}</button>)}
     {showMore&&<Popover.Root onOpenChange={()=>search('')}>
      <Popover.Trigger asChild>
       <button className="more">{limit?<>More <b>{hidden.length}</b><ChevronDown size={16}/></>:<><Menu size={18}/> Menu <b>{items.length}</b></>}</button>
      </Popover.Trigger>
      <Popover.Portal>
       <Popover.Content className="ds2-overflow" aria-label="More pages" align={limit?'end':'start'} side="bottom" sideOffset={8} collisionPadding={10}
        onOpenAutoFocus={e=>{e.preventDefault();(e.currentTarget as HTMLElement).querySelector<HTMLElement>('button')?.focus()}}
        onKeyDown={e=>{
         if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return
         e.preventDefault()
         const options=Array.from(e.currentTarget.querySelectorAll<HTMLElement>('input,button'))
         const index=options.indexOf(document.activeElement as HTMLElement)
         options[(index+(e.key==='ArrowDown'?1:-1)+options.length)%options.length]?.focus()
        }}>
        <label><Search size={16}/><input type="search" placeholder="Find a page" aria-label="Find a page" value={query} onChange={e=>search(e.target.value)}
          onKeyDown={e=>{if(e.key==='Enter'&&matches.length===1)e.currentTarget.closest('.ds2-overflow')?.querySelector<HTMLButtonElement>('button')?.click()}}/></label>
        {!matches.length&&<button onClick={()=>search('')}>No matches · Clear search</button>}
        {Array.from(new Set(matches.map(groupFor))).map(g=><section key={g}>
         {matches.length>5&&<h3>{g}</h3>}
         {matches.filter(p=>groupFor(p)===g).map(p=><Popover.Close key={p} onClick={()=>visit(p)}>
          {p}{p===active?<Check size={16}/>:!hidden.includes(p)&&<small>In bar</small>}
         </Popover.Close>)}
        </section>)}
       </Popover.Content>
      </Popover.Portal>
     </Popover.Root>}
    </div>
   </div>
   <div className="row utilities" ref={utilities}>
    {[
     {title:'Support',label:'Support and help',icon:<CircleHelp size={21}/>},
     {title:'Notifications',label:'Notifications, '+unread+' unread',icon:<><Bell size={20}/>{unread>0&&<b>{unread>99?'99+':unread}</b>}</>},
     {title:'Profile',label:'Profile',icon:<img src={portrait} alt=""/>}
    ].map(({title,label,icon})=><Popover.Root key={title} open={panel===title}
      onOpenChange={next=>next?open(title):setPanel(current=>current===title?'':current)}>
     <Popover.Trigger className="round" title={title} aria-label={label}>{icon}</Popover.Trigger>
     <Popover.Portal>
      <Popover.Content className="ds2-overflow ds2-utility" aria-label={title} side="bottom" align="end" sideOffset={8} collisionPadding={10}
       onInteractOutside={e=>{
        // Let the neighbouring trigger switch panels without closing on pointer-down.
        if(e.target instanceof Element&&utilities.current?.contains(e.target.closest('button')))e.preventDefault()
       }}>
    <div className="between"><h2>{switching?'Switch role':title}</h2><Popover.Close aria-label="Close"><X size={18}/></Popover.Close></div>
    {panel==='Profile'&&switching&&<>
     <small>Preview only · Your access stays the same</small>
     <div className="role-options">{roleNames.map(r=><button key={r} aria-pressed={r===previewRole} onClick={()=>{
      setPanel('')
      onRole(r)
     }}>{displayRole(r)}{r===previewRole?<Check size={16}/>:<small>{r==='Visitor'?'Form':menus[r].length}</small>}</button>)}</div>
     <button onClick={()=>setSwitching(false)}>Back to profile</button>
    </>}
    {panel==='Profile'&&!switching&&<>
     <div className="row"><img src={portrait} alt=""/><div>Ayesha Khan<small>{displayRole(previewRole)} · Preview</small></div></div>
     <button className="menu-line" onClick={()=>setSwitching(true)}><Users size={18}/> Switch role <ChevronsUpDown size={16}/></button>
     <button className="menu-line" aria-expanded={account} onClick={()=>showAccount(!account)}><UserRound size={18}/> Account details <ChevronsUpDown size={16}/></button>
     {account&&<p>ayesha@example.test<br/>KAPT · Nairobi</p>}
     {items.includes('Settings')&&<button onClick={()=>visit('Settings')}><Settings size={16}/>Settings</button>}
     <button onClick={()=>open('Support')}>Support</button>
    </>}
    {panel==='Support'&&<>
     <p>Help with KAPT accounts, access and software.</p>
     <details><summary>Where are my other pages?</summary>Open More or Menu, then search by page name. Your role determines which pages appear.</details>
     <details><summary>Why is a page missing?</summary>Check your role under Profile. Ask your workspace administrator to confirm access.</details>
     {items.includes('Support')&&<button className="dark" onClick={()=>visit('Support')}>Open support dashboard</button>}
     <details><summary>Contact KAPT support</summary><label>Describe the software issue<textarea placeholder="Preview only · nothing is sent"/></label></details>
    </>}
    {panel==='Notifications'&&<>
     <div className="between"><span>{unread} unread</span>{unread>0&&<button onClick={markRead}><Check size={16}/>Mark all read</button>}</div>
     {unread||history?<button className="menu-line" onClick={()=>visit(destination)}><Mail size={18}/><span>{unread?'New updates':'Read updates'}<small>{destination} · Preview</small></span><ArrowUpRight size={16}/></button>:<p>No notifications yet.</p>}
    </>}
      </Popover.Content>
     </Popover.Portal>
    </Popover.Root>)}
   </div>
   {extras}
  </div>
  {!system&&<div className="between wrap location"><div><small>{role} / {groupFor(active)}</small><h2>{active}</h2></div><span>{visible.length} visible · {hidden.length} in {limit?'More':'Menu'}</span></div>}
 </div>
}

export function NavigationPreview({previewRole:role,onRole}:SwitchProps){
 const [width,resize]=useState('Desktop')
 return <section className="nav-lab">
  <div className="between wrap">
   <DropdownMenu.Root modal={false}>
    <DropdownMenu.Trigger className="role-pill" aria-label={'Preview role: '+displayRole(role)}>
     <Users size={18}/>{displayRole(role)}
     <span>{role==='Visitor'?'Form':menus[role].length}</span><ChevronDown size={16}/>
    </DropdownMenu.Trigger>
    <DropdownMenu.Portal>
     <DropdownMenu.Content className="ds2-role-menu" align="start" sideOffset={8} collisionPadding={12} aria-label="Preview role">
      <DropdownMenu.RadioGroup value={role} onValueChange={value=>onRole(value as PreviewRole)}>
       {(Object.keys(menus) as PreviewRole[]).map(r=>
        <DropdownMenu.RadioItem key={r} value={r} textValue={displayRole(r)}>
         {displayRole(r)}
         <DropdownMenu.ItemIndicator><Check size={16}/></DropdownMenu.ItemIndicator>
         <small>{r==='Visitor'?'Form':menus[r].length}</small>
        </DropdownMenu.RadioItem>)}
      </DropdownMenu.RadioGroup>
     </DropdownMenu.Content>
    </DropdownMenu.Portal>
   </DropdownMenu.Root>
   <div className="row wrap">{['Desktop','Tablet'].map(w=><button key={w} className={width===w?'gold':''} aria-pressed={width===w} onClick={()=>resize(w)}>{w}</button>)}</div>
  </div>
  <RoleSample key={role} previewRole={role} onRole={onRole} width={width}/>
 </section>
}
function RoleSample({previewRole:role,onRole,width}:SwitchProps & {width:string}){
 const [page,choose]=useState(menus[role][0])
 const [count,setCount]=useState(3)
 const [version,reset]=useState(0)
 function sample(n:number){setCount(n);reset(v=>v+1)}
 return <>
  <div className={'preview-box '+width}>
   {role==='Visitor'?<section className="panel visitor-example"><h2>Visitor details</h2>
    <p>Form preview only · Use sample details</p>
    <label>Full name<input autoComplete="off" placeholder="Ayesha Khan"/></label>
    <label>Email<input type="email" autoComplete="off" placeholder="ayesha@example.test"/></label>
   </section>:<PreviewHeader key={version} role={displayRole(role)} previewRole={role} onRole={onRole} choose={choose} active={page} items={menus[role]} unread={count} read={()=>setCount(0)}/>}
  </div>
  {role!=='Visitor'&&<div className="between wrap"><p>Preview only. Extra pages move into More. Pick one to pin it in the bar.</p>
   <div className="row wrap">Inbox samples {[0,3,128].map(n=><button key={n} onClick={()=>sample(n)}>{n===0?'Empty':n+' unread'}</button>)}</div>
  </div>}
 </>
}
