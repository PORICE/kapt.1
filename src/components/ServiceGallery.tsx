import {useState} from 'react'
import type {ServiceListing} from '../firebase/marketplaceService'

const profiles = {
  logistics: ['cases truck warehouse scanner', 'Freight collection', 'Customs clearance', 'Delivery to stand', 'Empty case storage', 'Return shipping'],
  staffing: ['hosts desk expo', 'Guest reception', 'Badge scanning', 'Stand assistance', 'Language support'],
  accommodation: ['bedroom lobby', 'Single rooms', 'Shared rooms', 'Breakfast', 'Airport pickup'],
  hospitality: ['catering server coffee', 'Canapés', 'Coffee service', 'Lunch service', 'Dietary options'],
  transport: ['shuttle driver', 'Airport pickup', 'Hotel transfer', 'Venue shuttle', 'Return trip'],
  car_rentals: ['car keys', 'Compact car', 'SUV', 'Additional driver', 'Airport collection'],
  travel: ['plane terminal', 'Group fares', 'Checked baggage', 'Flexible tickets', 'Travel insurance'],
  experiences: ['safari giraffe', 'Guided tour', 'Private group', 'Hotel pickup', 'Meals'],
  exhibition_services: ['expo desk', 'Consultation', 'On-site support', 'Equipment', 'Setup and removal'],
  coffee: ['coffee plantation roasting', 'Farm walk', 'Coffee tasting', 'Roasting demo', 'Hotel pickup'],
  food: ['market skewers', 'Market tour', 'Food tasting', 'Dietary options', 'Hotel pickup'],
  gallery: ['artist gallery', 'Studio visit', 'Gallery tour', 'Meet the artists', 'Hotel pickup'],
  cycling: ['bikes forest', 'Bike rental', 'Trail guide', 'Helmet hire', 'Hotel pickup'],
  interpreters: ['desk hosts', 'Meeting interpretation', 'Stand demonstrations', 'Document translation'],
  apartments: ['bedroom lobby', 'Studio apartment', 'Multiple bedrooms', 'Housekeeping', 'Airport pickup'],
  photography: ['camera tripod expo', 'Stand photography', 'Team portraits', 'Event coverage', 'Edited images'],
  printing: ['printer graphics', 'Banners', 'Backdrops', 'Brochures', 'Delivery and installation'],
}

export function serviceProfile({id, category, title}: ServiceListing) {
  const custom = id.startsWith('sample-') ? id.slice(7) : ''
  const key = /photograph/i.test(title) ? 'photography' : Object.hasOwn(profiles,custom) ? custom : category
  const [images,...options] = profiles[key as keyof typeof profiles] ?? profiles.exhibition_services
  return {photos:images.split(' '),options}
}

const url = (name:string) => '/assets/services/'+name+'.jpg'

export function ServiceCover({listing}:{listing: ServiceListing}) {
  return <img className="size-full object-cover" alt="" src={url(serviceProfile(listing).photos[0])}/>
}

export function ServiceGallery({listing}:{listing: ServiceListing}) {
  const {photos} = serviceProfile(listing)
  const [index,setIndex] = useState(0)
  return <figure className="min-w-0 space-y-4 p-4">
    <img className="aspect-[4/3] w-full rounded-2xl object-cover" src={url(photos[index])}
      alt={listing.title+' · example '+(index+1)+' of '+photos.length}/>
    <div className="flex gap-2">
      {photos.map((photo,i)=><button key={photo} type="button" aria-pressed={index===i}
        aria-label={'Show photo '+(i+1)} onClick={()=>setIndex(i)}
        className="aspect-square w-16 min-w-0 overflow-hidden rounded-xl aria-pressed:ring-2 aria-pressed:ring-primary aria-pressed:ring-offset-2">
        <img src={url(photo)} className="size-full object-cover" alt=""/>
      </button>)}
    </div>
    <figcaption className="text-xs text-muted-foreground">AI-generated examples · {index+1} of {photos.length}</figcaption>
  </figure>
}
