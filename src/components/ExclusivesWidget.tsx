import {useEffect, useState} from 'react'
import {ArrowRight, Pause, Play} from 'lucide-react'
import {motion} from 'motion/react'
import {useMotionPreference} from './motion/useMotionPreference'
import {Button} from '../design-system/components/Primitives'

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

  return <section aria-label="Exclusives marketplace" className="flex flex-col items-stretch gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm md:flex-row md:items-center">
    <div className="relative aspect-[2/1] w-full shrink-0 overflow-hidden rounded-xl bg-secondary md:w-48">
      {examples.map(([,photo], i) => <img key={photo} src={'/assets/'+photo+'.jpg'} alt=""
        className="absolute inset-0 size-full object-cover motion-safe:transition-opacity motion-safe:duration-200"
        style={{opacity: index === i ? 1 : 0}}/>)}
    </div>
    <div className="min-w-0 flex-1 space-y-1">
      <h2 className="text-sm font-semibold">Exclusives</h2>
      <motion.p key={index} initial={reduced ? false : {opacity:0, y:4}} animate={{opacity:1,y:0}}
        transition={{duration:0.2}} className="font-display text-xl font-semibold">
        {examples[index][0]}
      </motion.p>
      <p className="text-sm text-muted-foreground">Rent equipment and request quotes for exhibition services and local experiences.</p>
    </div>
    <div className="flex flex-wrap items-center gap-2">
      {!reduced && <Button variant="ghost" size="icon" aria-label={paused ? 'Resume Exclusives examples' : 'Pause Exclusives examples'}
        onClick={() => setPaused(value => !value)}>
        {paused ? <Play size={16}/> : <Pause size={16}/>}
      </Button>}
      <Button onClick={onBrowse}>Browse Exclusives <ArrowRight size={16} aria-hidden="true"/></Button>
    </div>
  </section>
}
