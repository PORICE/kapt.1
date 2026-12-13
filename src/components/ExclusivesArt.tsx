import {useId} from 'react'
import {Bike, Images, Building2, Camera, Languages, Plane, Printer, CarFront, Armchair, Coffee, LampDesk, Monitor, MonitorSmartphone, PackageOpen, Sofa, Table2, Truck, Utensils} from 'lucide-react'

const palettes = [
  ['#f7cc9e','#df7646','#6e302d','#351d2d'],
  ['#cbe6e9','#79adaf','#276373','#113644'],
  ['#e2ddfc','#a198d9','#615992','#322c51'],
  ['#e3e8bd','#acba73','#567151','#203f3d'],
] as const

const rentalPhotos = new Set([
  'prod-boardroom-table-6', 'prod-ergonomic-chairs-4', 'prod-lounge-sofa-set',
  'prod-illuminated-counter', 'prod-4k-display-65', 'prod-touch-kiosk-43',
  'prod-espresso-station', 'prod-modular-shelving',
])

export function ExclusivesArt({category,title,product}:{category:string;title:string;product?:{id:string}}) {
  const id = useId()
  if (product && rentalPhotos.has(product.id)) {
    return <img className="block h-auto w-full" width={620} height={310} alt=""
      src={'/assets/rentals/'+product.id.slice(5)+'.jpg'} />
  }
  const colors = palettes[category==='experiences'?0:category==='accommodation'?1:category==='staffing'?2:category==='transport'?3:
    [...title].reduce((n,c)=>n+c.charCodeAt(0),0)%4]
  const [sky,light,mid,ink] = colors
  const car = category==='transport'
  const tour = category==='experiences' && !/coffee|cycling|food walk|gallery/i.test(title)
  const Icon = /cycling/i.test(title)?Bike:/gallery/i.test(title)?Images:/food walk/i.test(title)?Utensils:
    /apartments/i.test(title)?Building2:/coffee/i.test(title)?Coffee:/photo/i.test(title)?Camera:/print/i.test(title)?Printer:
    category==="car_rentals"?CarFront:category==="travel"?Plane:category==="staffing"?Languages:
    /chair|seat/i.test(title)?Armchair:/sofa|lounge/i.test(title)?Sofa:/table/i.test(title)?Table2:
    /espresso/i.test(title)?Coffee:category==='Electronics'?Monitor:category==='Interactive equipment'?MonitorSmartphone:
    category==='logistics'?Truck:category==='hospitality'?Utensils:category==='Reception equipment'?LampDesk:PackageOpen
  return <svg aria-hidden="true" className="block w-full" viewBox="0 0 400 240">
    <defs>
      <linearGradient id={id} x2="0.8" y2="1">
        <stop stopColor={sky}/><stop offset="1" stopColor={light}/>
      </linearGradient>
      <pattern id={id+'w'} width="21" height="21" patternUnits="userSpaceOnUse">
        <rect x="3" y="3" width="11" height="15" fill={sky}/>
      </pattern>
    </defs>
    <rect width="400" height="240" fill={'url(#'+id+')'}/>
    <circle cx="296" cy="75" r="54" fill="#fff4ce"/>
    <path fill={light} d="M0 142L84 85l51 29 69-54 110 72 86-36v144H0Z"/>
    <path fill={mid} opacity=".6" d="M0 154Q91 95 205 152T400 130v110H0Z"/>
    {tour ? <>
      <path fill={mid} d="M0 182Q115 145 270 189T400 158v82H0Z"/>
      <path fill={ink} d="M113 222l8-94-51-32 53 21 46-30-38 42 2 93Z"/>
      <path fill={ink} d="M26 95Q15 78 52 72Q64 52 105 57Q145 37 182 64Q218 68 215 86Q206 101 158 99Q115 115 92 101Q48 109 26 95M0 192Q126 176 254 217L400 196v44H0Z"/>
      <path stroke={ink} fill="none" strokeWidth="3" d="M242 58q9-3 14 4 3-8 11-9m-2-17q8 0 10 5 4-7 12-6"/>
    </> : car ? <>
      <path fill={mid} d="M0 170V89h35v-35h37v72h26V66h32v77h189V94h33v27h22V69h26v120H0Z"/>
      <path fill={ink} d="M0 177h400v63H0z"/>
      <path stroke={sky} strokeWidth="4" strokeDasharray="66 24" d="M0 222h400"/>
      <path fill={sky} d="M45 166l9-40 43-7 46-36h103l45 37 50 14 18 36-20 8H50Z"/>
      <path fill={ink} d="M112 120l37-30h42v30zm87-30h44l34 30h-78z"/>
      {[105,295].map(x=><g key={x}><circle cx={x} cy="174" r="27" fill={ink}/><circle cx={x} cy="174" r="14" fill={light}/></g>)}
      <path stroke={mid} strokeWidth="5" d="M210 132h16m89 10h26"/>
    </> : category==='accommodation' && !/apartments/i.test(title) ? <>
      <path fill={mid} d="M0 196V83h78V46h127v150Z"/>
      <path fill={'url(#'+id+'w)'} d="M0 96h69v93H0zM84 60h116v129H84z"/>
      <path fill={ink} d="M42 208V26h127v182ZM200 213v-87h140v87Z"/>
      <path fill={'url(#'+id+'w)'} d="M49 42h112v126H49ZM212 135h116v58H212Z"/>
      <path fill={sky} d="M82 212v-21a22 22 0 0 1 44 0v21Z"/>
      <path fill={mid} d="M0 205h400v35H0Z"/>
      <path stroke={sky} strokeWidth="3" d="M16 219h109m20 8h87m78-12h50"/>
      <path fill={ink} d="M345 211l-9-120-41 26q-2-26 30-33l-46-6q23-23 49-6l-12-36q22 4 24 35 24-37 50-15l-37 22q33-5 43 27l-49-16 10 122Z"/>
    </> : category==='staffing' && !/interpret/i.test(title) ? <>
      {[125,258].map((x,i)=><g key={x} transform={'translate('+x+' '+(i?6:24)+')'}>
        <path fill={ink} d="M-44 70a44 44 0 0 1 88 0v55h-88Z"/>
        <path fill={i?'#995039':'#bd7653'} d="M-27 65q27 0 40-22l16 22v15q0 16-17 23v24h-24v-24q-15-7-15-23Z"/>
        <path fill={i?ink:mid} d="M-84 240l12-94q4-22 59-36l13 14 13-14q54 14 59 36l12 94Z"/>
        <path fill={sky} d="M-14 111l14 13 14-13-14 62Z"/>
        <path fill="none" stroke={light} strokeWidth="4" d="M-18 116l18 64 18-64"/>
        <rect x="-14" y="175" width="28" height="35" rx="3" fill="#fff"/>
        <path stroke={ink} strokeWidth="3" d="M-9 189H9m-18 7H4"/>
      </g>)}
    </> : <>
      <path fill={sky} opacity=".7" d="M0 188h400v52H0Z"/>
      <ellipse cx="208" cy="193" rx="106" ry="10" fill={ink} opacity=".15"/>
      <Icon x="116" y="31" width="168" height="168" strokeWidth={1.25} fill={sky} color={ink}/>
    </>}
  </svg>
}
