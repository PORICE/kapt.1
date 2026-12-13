import {useEffect, useState} from 'react'
import {ArrowUpRight, Pause, Play, ShoppingBag} from 'lucide-react'
import {motion} from 'motion/react'
import {useMotionPreference} from './motion/useMotionPreference'
import {Button, SurfaceCard} from '../design-system/components/Primitives'

const examples = [
  ['Rent a complete stand setup', 'packages/pkg-business'],
  ['Hire exhibition hosts', 'services/hosts'],
  ['Find rooms for your team', 'services/bedroom'],
  ['Arrange airport transfers', 'services/shuttle'],
  ['Explore guided safaris', 'services/safari'],
] as const

export function ExclusivesWidget({onBrowse}: {onBrowse: () => void}) {
  const reduced = useMotionPreference()
  const [paused, setPaused] = useState(false)
  const [index, setIndex] = useState(0)
  useEffect(() => {
    if (reduced || paused) return
    const timer = window.setInterval(() => {
      if (!document.hidden) setIndex(current => (current + 1) % examples.length)
    }, 5000)
    return () => window.clearInterval(timer)
  }, [paused, reduced])

  return <SurfaceCard>
  <section aria-label="Exclusives marketplace" className="space-y-4">
    <div className="flex items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 font-display font-semibold">
        <ShoppingBag size={18} aria-hidden="true"/> Exclusives
      </h2>
      <div className="flex items-center gap-2">
        <div aria-hidden="true" className="flex gap-1">
          {examples.map(([title], i) => <span key={title}
            className={'h-1 rounded-full '+(index===i ? 'w-4 bg-foreground' : 'w-1 bg-muted-foreground/30')}/>)}
        </div>
        {!reduced && <Button variant="ghost" size="icon" className="-my-2 -mr-2"
          aria-label={paused ? 'Resume Exclusives examples' : 'Pause Exclusives examples'}
          onClick={() => setPaused(value => !value)}>
          {paused ? <Play size={16}/> : <Pause size={16}/>}
        </Button>}
      </div>
    </div>
    <div className="relative aspect-[2/1] w-full overflow-hidden rounded-xl bg-secondary">
      {examples.map(([,photo], i) => <img key={photo} src={'/assets/'+photo+'.jpg'} alt=""
        className="absolute inset-0 size-full object-cover motion-safe:transition-opacity motion-safe:duration-200"
        style={{opacity: index === i ? 1 : 0}}/>)}
    </div>
    <div className="@container space-y-2">
      <motion.p key={index} initial={reduced ? false : {opacity:0, y:4}} animate={{opacity:1,y:0}}
        transition={{duration:0.2}} className="min-h-[2lh] @xs:min-h-[1lh] font-display text-xl font-semibold leading-tight">
        {examples[index][0]}
      </motion.p>
      <p className="text-sm text-muted-foreground">Rent equipment and request quotes for exhibition services and local experiences.</p>
    </div>
    <Button className="w-full" onClick={onBrowse}>Browse Exclusives <ArrowUpRight size={16} aria-hidden="true"/></Button>
  </section>
  </SurfaceCard>
}
