import {ChromeGlass,useGlass} from '../design-system/Glass'
import {variables,light} from '../design-system/tokens'
import {lazy,Suspense,useEffect,useRef,useState,type ReactNode} from 'react'
import {Dialog,DropdownMenu as Menu,Tabs,Tooltip} from 'radix-ui'
import {motion,MotionConfig,useReducedMotion} from 'motion/react'
import {useCountUp} from 'react-countup'
import {Toaster,toast} from 'sonner'
import {Bar,BarChart,CartesianGrid,ResponsiveContainer,Tooltip as ChartTooltip,XAxis,YAxis} from 'recharts'
import {ArrowDown,ArrowLeftRight,ArrowUp,Bell,CalendarDays,Check,ChevronDown,CircleHelp,CircleUserRound,Coins,Ellipsis,FileText,Info,Layers,LayoutGrid,LogOut,Mail,Menu as MenuIcon,Moon,Nfc,PanelRight,Plus,Search,Settings,Sun,Ticket,Users,Wallet,WalletCards,X} from 'lucide-react'
import {Button} from '../components/ui/button'
import {Activity} from './Activity'
import styles from './preview.css?inline'

const GlassControls=lazy(()=>import('./GlassControls'))
function GlassExamples(){
  const glass=useGlass(true)
  const [visible,setVisible]=useState(false)
  return <section className="paper space-y-4" id="glass">
    <h2>Liquid Glass</h2>
    <p>{glass?'Shared WebGL2 renderer · Quick motion':'Lightweight mode · Glass surfaces use the static fallback on this device.'}</p>
    {!glass && !location.search.includes('glass=full') && <a href="?glass=full#glass">Check full rendering on this device</a>}
    {glass && <button className="outline-pill justify-self-start" aria-expanded={visible} onClick={()=>setVisible(!visible)}>{visible?'Hide':'Try'} interactive examples</button>}
    {glass && visible && <Suspense fallback={<p>Loading controls…</p>}><GlassControls/></Suspense>}
  </section>
}
const pages=['Overview','Activity','Foundations','Controls','Forms','References']
const rail=[LayoutGrid,CalendarDays,Layers,FileText,Mail,Users]
const references=[
  ['1-full-dashboard','Full dashboard','Three equal columns, separated rail groups and a two-column activity table.'],
  ['2-zoomed-in-detail','Detail view','Fine outlines, circular selection, nested wallet tiles and diagonal progress hatching.'],
  ['3-laptop-mockup','Laptop mockup','Compact top navigation and soft, nearly shadowless cards on a pale canvas.']
]
const source=(i:number)=>'/preview-sources/'+references[i][0]+'.jpeg'
const inspirations=[
  ['Behance · Mobile banking','https://www.behance.net/gallery/244212941/Fintech-Mobile-Banking-UXUI','Proposed mobile layout keeps balances first and puts navigation within thumb reach.'],
  ['Mobbin · Bank app patterns','https://mobbin.com/explore/mobile/screens/bank-app','Proposed empty states pair one short explanation with a recovery action.'],
  ['shadcn/ui · Dashboard blocks','https://ui.shadcn.com/blocks/dashboard','Proposed table interactions keep sorting in the header and row actions in a menu.']
]
const icons=[Wallet,WalletCards,Users,Ticket]
const metrics=['Stand income','Event costs','New leads','Registrations']
const currency={USD:['$','US',28400],EUR:['€','EU',13650],GBP:['£','GB',8900]} as const
type Currency=keyof typeof currency
const currencies=Object.keys(currency) as Currency[]
const chart=[['Jan',19,15],['Feb',14,27],['Mar',10,24],['Apr',17,20],['May',14,28],['Jun',24,24],['Jul',18,20],['Aug',11,19]].map(([month,costs,income])=>({month,costs,income}))
import { palette } from '../design-system/tokens'
const vars=(tokens:typeof palette)=>Object.entries(tokens).map(([name,color])=>'--'+name+':'+color).join(';')
const themeCSS=':root{'+vars(palette)+'}'
function Money({value,prefix=''}:{value:number,prefix?:string}){
  const reduce=useReducedMotion()
  const ref=useRef<HTMLSpanElement>(null!)
  useCountUp({ref,end:value,duration:reduce?0:.28,separator:','})
  return <>{prefix}<span ref={ref}/></>
}
function Tip({label,children}:{label:string,children:ReactNode}){
  return <Tooltip.Root><Tooltip.Trigger asChild>{children}</Tooltip.Trigger><Tooltip.Portal><Tooltip.Content className="warm-tip" sideOffset={6}>{label}</Tooltip.Content></Tooltip.Portal></Tooltip.Root>
}
function Delta({amount}:{amount:number}){
  return <div className="delta"><span data-negative={amount<0}>{amount<0?<ArrowDown/>:<ArrowUp/>}{Math.abs(amount)}%</span> this month</div>
}
function Income(){
  return <article className="paper income" data-glass-host=""><ChromeGlass/><h2>Exhibition revenue</h2><p>Monthly sales and operating costs</p>
    <div className="panel graph">
      <div className="row"><b>Event totals</b><small><i/>Sales <i/>Costs</small></div>
      <div className="plot">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chart} barCategoryGap="15%" margin={{top:8,right:0,left:0,bottom:0}}>
          <defs><pattern id="hatch" patternUnits="userSpaceOnUse" width="5" height="5" patternTransform="rotate(40)">
            <rect width="5" height="5" fill="var(--accent)"/><path d="M0 0V5" stroke="white" strokeOpacity=".42" strokeWidth="1.6"/>
          </pattern></defs>
          <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="4 4"/>
          <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{fontSize:12,fill:'var(--muted)'}} interval={0}/>
          <YAxis width={34} axisLine={false} tickLine={false} tickFormatter={v=>v+'k'} domain={[0,50]} ticks={[0,10,20,30,40,50]} tick={{fontSize:12,fill:'var(--muted)'}}/>
          <ChartTooltip cursor={false} contentStyle={{background:'var(--surface)',border:'1px solid var(--line)',borderRadius:12}} itemStyle={{color:'var(--ink)'}} formatter={v=>'$'+v+'k'}/>
          <Bar name="Costs" dataKey="costs" stackId="a" radius={5} fill="var(--ink)" stroke="var(--panel)" strokeWidth={2} isAnimationActive={false}/>
          <Bar name="Sales" dataKey="income" stackId="a" radius={5} fill="url(#hatch)" stroke="var(--panel)" strokeWidth={2} isAnimationActive={false}/>
        </BarChart>
      </ResponsiveContainer>
      </div>
    </div>
  </article>
}
function Funds({open}:{open:(s:string)=>void}){
  const [unit,setUnit]=useState<Currency>('USD')
  const [sign,flag,total]=currency[unit]
  return <article className="paper funds" data-glass-host=""><ChromeGlass/>
    <div className="row"><span>Available balance</span><Menu.Root>
      <Menu.Trigger className="currency" aria-label={'Currency '+unit}><i className={'flag '+flag}/> {unit}<ChevronDown/></Menu.Trigger>
      <Menu.Portal><Menu.Content className="warm-menu" align="end">{currencies.map(key=><Menu.Item key={key} onSelect={()=>setUnit(key)}><i className={'flag '+currency[key][1]}/> {key}{unit===key&&<Check/>}</Menu.Item>)}</Menu.Content></Menu.Portal>
    </Menu.Root></div>
    <strong className="figure"><Money key={unit} prefix={sign} value={total}/>.00</strong>
    <Delta amount={6}/>
    <div className="pair actions">{['Transfer','Request'].map(name=><Button variant="plain" size="custom" className="pill" key={name} onClick={()=>open(name+' · '+unit)}><ArrowLeftRight/>{name}</Button>)}</div>
    <div className="wallets panel"><div>Wallets <span>· 3 currencies</span></div>
      <div className="wallet-grid">{currencies.map((key,i)=><button key={key} onClick={()=>setUnit(key)} aria-pressed={key===unit}>
        <span className="row"><i className={'flag '+currency[key][1]}/> {key}<Ellipsis/></span>
        <b>{currency[key][0]}{currency[key][2].toLocaleString('en-US')}</b>
        <small>Limit {currency[key][0]}{[35,20,12][i]}k / month</small>
        <small className="status" data-status={i===2?'Inactive':'Active'}>{i===2?'Inactive':'Active'}</small>
      </button>)}</div>
    </div>
  </article>
}
function Cards({add}:{add:()=>void}){
  const [chosen,choose]=useState(0)
  return <div className="stack">
    <article className="paper spending" data-glass-host=""><ChromeGlass/><h2>Event spending limit</h2>
      <div className="track" role="progressbar" aria-label="Budget used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={37}><div/></div>
      <div className="row"><span><b>$7,400</b> spent out of</span>$20,000</div>
    </article>
    <article className="paper cards" data-glass-host=""><ChromeGlass/><div className="row"><h2><WalletCards/>My cards</h2><button className="outline-pill" onClick={add}><Plus/>Add new</button></div>
      <div className="plastic-row">{['4021','9358'].map((last,i)=><button className="plastic" key={last} aria-pressed={chosen===i} onClick={e=>{choose(i);e.currentTarget.scrollIntoView({block:'nearest',inline:'nearest'})}}>
        <span className="row"><Nfc/><small>{chosen===i?'Active':'Reserve'}</small><i/></span>
        <span className="row"><span><small>Card number</small>•••• •••• {last}</span><span><small>EXP</small>08/29</span><span><small>CVV</small>•••</span></span>
      </button>)}</div>
    </article>
  </div>
}
function DemoForm({submit}:{submit:()=>void}){
  return <form onSubmit={e=>{e.preventDefault();submit()}}>
    <label>Description<input required placeholder="Exhibition services"/></label>
    <label>Category<select><option>Stand equipment</option><option>Transport</option><option>Accommodation</option></select></label>
    <button className="pill">Save example</button>
  </form>
}

function Library({open,compare}:{open:(s:string)=>void,compare:(i:number)=>void}){
  const [loading,setLoading]=useState(false)
  return <div className="library">
    <section id="foundations" className="paper">
      <div className="row"><h2>Foundations</h2><button className="outline-pill" onClick={()=>compare(0)}><PanelRight/>Compare reference</button></div>
      <p>Light palette · Liquid Glass controls use #065ECB for actions and #3291FF for highlights.</p>
      <div className="swatches">{Object.entries(palette).map(([name,value])=><div key={name}><div style={{background:value}}/>{name}<small>{value}</small></div>)}</div>
      <div className="pair specimens"><div>
        <h2>Geist Sans</h2>
        {['Good morning, Amina','$28,400.00','Exhibition revenue','Wallet balance','Table header','Monthly limit'].map((line,i)=><div key={line}>
          <span className={['greeting','figure','title','label','column','caption'][i]}>{line}</span>
          <small>{['Greeting · 40 / 600','Stat · 36 / 500','Card title · 20 / 500','Label · 14 / 400','Header · 13 / 500','Caption · 12 / 400'][i]}</small>
        </div>)}
      </div><div>
        <h2>Shape & spacing</h2>
        <div className="paper example">Card · 24px radius and padding<div className="panel">Nested tile · 16px radius</div></div>
        <p>16px card gaps · 1.5px icon strokes · soft shadow at 3% opacity</p>
        <div className="row">{[4,8,12,16,24,32].map(n=><div key={n}><div className="ruler" style={{width:n}}/>{n}px</div>)}</div>
        <div className="row">{icons.map(Icon=><Icon key={Icon.displayName} size={20}/>)}</div>
      </div></div>
    </section>
    <section id="controls" className="paper"><h2>Button states</h2>
      {['Primary','Secondary'].map(style=><div key={style}><p>{style}</p><div className="states">
        {['Default','Hover','Pressed','Focus','Disabled','Loading'].map(state=><div key={state}><small>{state}</small>
          <button className={'pill '+style} data-example={state} disabled={state==='Disabled'||state==='Loading'} onClick={()=>open(style==='Primary'?'Transfer':'Request')}>
            {state==='Loading'?<span className="busy" aria-label="Loading"/>:<ArrowLeftRight/>}{style==='Primary'?'Transfer':'Request'}
          </button>
        </div>)}
      </div></div>)}
      <p>Proposed motion · 150ms hover, 100ms press, 200ms theme change. Reduced motion skips movement.</p>
    </section>
    <section id="forms" className="paper">
      <h2>Forms & feedback</h2><p>Proposed additions · Try the controls with sample data. Nothing is sent.</p>
      <div className="pair">
        <DemoForm submit={()=>toast.success('Example saved in this preview')}/>
        <Tabs.Root defaultValue="empty" className="panel">
          <Tabs.List aria-label="Feedback state">{['Empty','Loading'].map(name=><Tabs.Trigger key={name} value={name.toLowerCase()}>{name}</Tabs.Trigger>)}</Tabs.List>
          <Tabs.Content value="empty"><div className="blank"><Mail/>No invitations yet<button className="pill" onClick={()=>open('Invite exhibitor')}>Invite exhibitor</button></div></Tabs.Content>
          <Tabs.Content value="loading" aria-label="Loading invitations"><div className="skeleton"/><div className="skeleton"/><div className="skeleton"/></Tabs.Content>
        </Tabs.Root>
      </div>
      <div className="examples"><button className="outline-pill" onClick={()=>open('New expense')}>Open dialog</button><button className="outline-pill" onClick={()=>toast.success('Sample order saved')}>Show toast</button>
      <button disabled={loading} className="outline-pill" onClick={()=>{setLoading(true);setTimeout(()=>setLoading(false),1500)}}>{loading?<span className="busy"/>:'Test loading'}</button></div>
    </section>
    <GlassExamples/>
    <section className="paper" id="references"><h2>References</h2>
      <p><a href="https://liquidglass.onemorethink.dev/docs/introduction">Liquid Glass UI ↗</a> · Current renderer and controls</p>
      <h3>Earlier layout studies</h3>
      <p>Supplied screenshots · Select an image to compare it with the live preview.</p>
      <div className="refs">{references.map(([,title,note],i)=><button key={title} onClick={()=>compare(i)}>
        <img src={source(i)} loading="lazy" alt={title}/><b>{title}</b><p>{note}</p>
      </button>)}</div>
      <h3>Earlier component studies</h3>
      {inspirations.map(([title,url,note])=><p key={url}><a target="_blank" rel="noreferrer" href={url}>{title} ↗</a> · {note}</p>)}
      <p><a href="https://pageflows.com/" target="_blank" rel="noreferrer">Page Flows ↗</a> was unavailable during research. The dialog and toast examples are KAPT proposals.</p>
    </section>
  </div>
}
function Showcase(){
  useEffect(()=>{
    if(location.hash==='#glass') document.getElementById('glass')?.scrollIntoView()
  },[])
  const [current,select]=useState(0)
  const [dialog,open]=useState('')
  const [comparison,compare]=useState<number|null>(null)
  const reduced=useReducedMotion()
  function go(i:number){
    select(i)
    if(!i)window.scrollTo({top:0})
    else document.getElementById(pages[i].toLowerCase())?.scrollIntoView({block:'start'})
  }
  useEffect(()=>{
    document.title='KAPT · Design system'
    function sync(){
      const active=pages.reduce((last,name,i)=> (document.getElementById(name.toLowerCase())?.getBoundingClientRect().top??Infinity)<125?i:last,0)
      select(window.innerHeight+scrollY>=document.documentElement.scrollHeight-2?pages.length-1:active)
    }
    window.addEventListener('scroll',sync)
    return ()=>window.removeEventListener('scroll',sync)
  },[])
  const compareSource=(i:number)=>{compare(i);go(0)}
  return <div className={'review '+(comparison!==null?'split':'')}>
    <style>{themeCSS+styles+':root{'+Object.entries(variables(light)).map(([k,v])=>k+':'+v).join(';')+'}'}</style>
    <div className="kapt-sky" aria-hidden="true"/>
    <div className="stage">
      <header>
        <button className="capsule logo" onClick={()=>go(0)}><span>K</span>KAPT</button>
        <nav className="capsule" data-glass-host=""><ChromeGlass/>{pages.map((name,i)=><button key={name} aria-current={current===i?'page':undefined} onClick={()=>go(i)}>{name}</button>)}</nav>
        <div className="right">
          <div className="capsule">
            <Tip label="Search activity"><button className="icon" aria-label="Find an order" onClick={()=>{go(1);document.getElementById('order-search')?.focus()}}><Search/></button></Tip>
            <Tip label="Notifications"><button className="icon alert-dot" aria-label="Notifications" onClick={()=>toast('One order is pending',{description:'Team accommodation · KP-0823'})}><Bell/></button></Tip>
            <Tip label="Compare references"><button className="icon" aria-label="Compare references" onClick={()=>compareSource(0)}><Info/></button></Tip>
          </div>
          <Menu.Root>
            <Menu.Trigger className="capsule profile" aria-label="Preview menu"><span>AK</span><span>Amina Kariuki<small>amina@example.com</small></span><ChevronDown/><MenuIcon/></Menu.Trigger>
            <Menu.Portal><Menu.Content className="warm-menu" align="end">
              {pages.map((page,i)=><Menu.Item key={page} onSelect={()=>go(i)}>{page}</Menu.Item>)}
              <Menu.Item onSelect={()=>compareSource(0)}>Compare references</Menu.Item>
              <Menu.Item onSelect={()=>location.assign('/')}>Exit preview</Menu.Item>
            </Menu.Content></Menu.Portal>
          </Menu.Root>
        </div>
      </header>
      <div className="workspace">
        <aside>
          <div className="capsule rail" data-glass-host=""><ChromeGlass/>
            {rail.map((Icon,i)=><Tip key={pages[i]} label={pages[i]}><button className="icon" aria-label={pages[i]} aria-current={current===i?'page':undefined} onClick={()=>go(i)}><Icon/></button></Tip>)}
          </div>
          <div className="capsule end">
            <Tip label="Preview help"><button className="icon" aria-label="Preview help" onClick={()=>open('Preview help')}><CircleHelp/></button></Tip>
            <Tip label="Exit preview"><button className="icon" aria-label="Exit preview" onClick={()=>location.assign('/')}><LogOut/></button></Tip>
          </div>
        </aside>
        <main>
          <div className="welcome"><h1 className="greeting">Good morning, Amina</h1><p>Track your exhibition budget, orders and leads in one place.</p></div>
          <motion.div className="board" initial={reduced?false:{opacity:0,y:5}} animate={{opacity:1,y:0}} transition={{duration:.2}}>
            <Funds open={open}/>
            <article className="paper matrix">{metrics.map((name,i)=>{
              const Icon=icons[i]
              return <motion.div key={name} className="panel stat" whileHover={{y:-1}} transition={{duration:.15}}>
                <div className="row">{name}<span><Icon/></span></div>
                <strong className="figure"><Money value={[6820,3750,284,1260][i]} prefix={i<2?'$':''}/></strong>
                <Delta amount={[8,-4,16,12][i]}/>
              </motion.div>
            })}</article>
            <Income/><Cards add={()=>open('Add a card')}/><Activity/>
          </motion.div>
          <Library open={open} compare={compareSource}/>
        </main>
      </div>
    </div>
    {comparison!==null&&<section className="comparison paper">
      <div className="row"><select aria-label="Reference image" value={comparison} onChange={e=>compare(Number(e.target.value))}>{references.map(([,title],i)=><option key={title} value={i}>{title}</option>)}</select>
      <button className="icon" aria-label="Close comparison" onClick={()=>compare(null)}><X/></button></div>
      <a target="_blank" href={source(comparison)} rel="noreferrer"><img src={source(comparison)} alt={references[comparison][1]}/></a>
      <p>{references[comparison][2]}</p>
    </section>}
    <Dialog.Root open={!!dialog} onOpenChange={v=>{if(!v)open('')}}>
      <Dialog.Portal><Dialog.Overlay className="warm-overlay"/><Dialog.Content className="warm-modal">
        <div className="row"><Dialog.Title>{dialog}</Dialog.Title><Dialog.Close className="icon" aria-label="Close"><X/></Dialog.Close></div>
        <Dialog.Description>{dialog==='Preview help'?'Use the rail to visit each example. Select the info icon to compare the supplied screenshots. Exit returns to KAPT without signing you out.':'Proposed dialog · Sample data only. No payments or invitations will be sent.'}</Dialog.Description>
        {dialog!=='Preview help'&&<form onSubmit={e=>{e.preventDefault();open('');toast.success('Preview confirmed')}}>
          {dialog.startsWith('Invite')?<label>Exhibitor email<input required type="email" placeholder="team@example.com"/></label>:dialog.startsWith('Add')?<label>Card nickname<input required placeholder="Event operations"/></label>:<label>Amount<input type="number" required min=".01" step=".01" placeholder="0.00"/></label>}
          <button className="pill">Confirm example</button>
        </form>}
      </Dialog.Content></Dialog.Portal>
    </Dialog.Root>
    <Toaster theme="light"/>
  </div>
}
export default function DesignSystem(){
  return <MotionConfig reducedMotion="user"><Tooltip.Provider delayDuration={250}><Showcase/></Tooltip.Provider></MotionConfig>
}
