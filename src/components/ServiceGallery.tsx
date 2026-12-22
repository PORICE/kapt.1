import {useState} from 'react'
import {ChevronLeft, ChevronRight} from 'lucide-react'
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
  const total = photos.length
  const go = (next:number) => setIndex((next + total) % total)

  return <figure className="min-w-0">
    <div className="relative overflow-hidden bg-secondary/40">
      <img className="aspect-[4/3] w-full object-cover sm:aspect-[16/10]" src={url(photos[index])}
        alt={listing.title+' example '+(index+1)+' of '+total}/>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/35 to-transparent" />
      <div className="absolute bottom-3 left-3 rounded-full bg-black/45 px-3 py-1 text-xs font-medium text-white backdrop-blur">
        AI-generated examples
      </div>
      <div className="absolute bottom-3 right-3 rounded-full bg-black/55 px-3 py-1 text-xs font-semibold tabular-nums text-white backdrop-blur">
        {index+1} / {total}
      </div>
      {total > 1 && <>
        <button type="button" aria-label="Previous photo" onClick={()=>go(index-1)}
          className="absolute left-3 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-card/90 text-foreground shadow-sm backdrop-blur transition hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <button type="button" aria-label="Next photo" onClick={()=>go(index+1)}
          className="absolute right-3 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-card/90 text-foreground shadow-sm backdrop-blur transition hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <ChevronRight size={18} aria-hidden="true" />
        </button>
      </>}
    </div>

    {total > 1 && <div className="border-t border-border bg-card p-3 sm:p-4">
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {photos.map((photo,i)=><button key={photo} type="button" aria-pressed={index===i}
          aria-label={'Show photo '+(i+1)} onClick={()=>setIndex(i)}
          className="group relative aspect-[4/3] min-w-0 overflow-hidden rounded-xl border border-border bg-secondary/40 ring-offset-background transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:border-primary aria-pressed:ring-2 aria-pressed:ring-primary/25">
          <img src={url(photo)} className="size-full object-cover transition duration-200 group-hover:scale-[1.03]" alt=""/>
          {index!==i && <span className="absolute inset-0 bg-background/10 transition group-hover:bg-transparent" aria-hidden="true" />}
        </button>)}
      </div>
    </div>}
  </figure>
}
