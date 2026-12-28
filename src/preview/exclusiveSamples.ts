import {serviceProfile} from '../components/ServiceGallery'
import type {ServiceListing} from '../firebase/marketplaceService'

export const collections=['Rental packages','Equipment rentals','Exhibition services','Hotels & transport','Experiences']
export type Product={id:string;title:string;group:number;info:string;description:string;photos:string[];action:string;price?:number;parts?:Product[];discount?:number;options?:string[]}
const photo=(folder:string,id:string)=>'/assets/'+folder+'/'+id+'.jpg'
const equipment:Product[]=[
 ['illuminated-counter','Illuminated counter','150 × 55 × 105 cm','A lockable reception desk with warm LED lighting and enclosed storage.',390],
 ['boardroom-table-6','Glass meeting table','200 × 100 × 75 cm','Tempered glass on a brushed steel frame with space for six delegates.',340],
 ['ergonomic-chairs-4','Executive mesh chairs','Set of four','Four ergonomic chairs for your meeting area, each 62 × 60 × 92 cm.',220],
 ['4k-display-65','65″ 4K display','Floor stand included','An anti-glare display on a weighted stand for presentations and demos.',520],
 ['lounge-sofa-set','Nordic lounge suite','240 × 160 cm footprint','A charcoal sofa, two armchairs and a travertine side table.',580],
 ['touch-kiosk-43','43″ touch kiosk','102 × 58 × 135 cm','A freestanding touchscreen for browsing products on the stand.',640],
 ['espresso-station','Espresso bar','110 × 65 × 115 cm','A dual-group espresso machine, grinder and chilled water station.',780],
 ['modular-shelving','Display plinths','Pair · 50 × 50 × 160 cm','Two illuminated product showcases with concealed storage.',290]
].map(([id,title,info,description,price])=>({id:String(id),title:String(title),info:String(info),description:String(description),price:Number(price),group:1,action:'Rent',photos:[photo('rentals',String(id))]}))
const packages:Product[]=['Essential','Business','Executive'].map((name,i)=>{
 const id='pkg-'+name.toLowerCase()
 const parts=equipment.slice(0,[3,5,7][i])
 const discount=[8,12,15][i]
 return {id,title:name+' package',group:0,info:parts.length+' items · Save '+discount+'%',description:[
 'Welcome guests with a reception counter, a glass meeting table and four chairs.',
 'Add a dedicated lounge and a 65″ screen for presentations and private meetings.',
 'Host product demonstrations and serve coffee with a touch kiosk and espresso bar.'
 ][i],parts,discount,price:Math.round(parts.reduce((sum,p)=>sum+p.price!,0)*(1-discount/100)),photos:[photo('packages',id),...parts.map(p=>p.photos[0])],action:'Customize'}
})
const services:Product[]=[
 ['staffing','Exhibition hostesses','Guest services','Welcome visitors, check badges and direct guests to your team.','Hire'],
 ['photography','Event photography','Photography','Capture your team, product launches and stand activity.','Hire'],
 ['logistics','Freight & storage','Logistics','Coordinate freight delivery, collection and empty case storage.','Enquire'],
 ['hospitality','Stand catering','Hospitality','Plan refreshments and meals around your exhibition schedule.','Enquire'],
 ['accommodation','Hotel stays','Hotels','Find rooms for delegates near the venue.','Enquire'],
 ['transport','Airport transfers','Transport','Arrange arrival and departure transfers for your team.','Hire'],
 ['car_rentals','Private car hire','Transport','Choose a vehicle and arrange pickup for exhibition week.','Hire'],
 ['travel','Group flights','Travel','Coordinate flight options and luggage for your delegation.','Enquire'],
 ['experiences','Guided safari','Wildlife','Take a guided wildlife drive outside Nairobi with your team.','Enquire'],
 ['coffee','Coffee farm tasting','Coffee','Follow the beans from the plantation to the roasting room.','Enquire'],
 ['food','Nairobi food walk','Food','Explore local markets and sample street food with a guide.','Enquire'],
 ['gallery','Studio visits','Art','Meet local artists in their studios and visit a gallery.','Enquire']
].map(([id,title,info,description,action],i)=>{
 const profile=serviceProfile({id:'sample-'+id,category:id,title} as ServiceListing)
 return {id,title,info,description,action,group:2+Math.floor(i/4),options:profile.options,photos:profile.photos.map(p=>photo('services',p))}
})
export const products=[...packages,...equipment,...services]
