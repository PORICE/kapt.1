import {useEffect, useId, useRef, useState, type ReactNode} from 'react'
import {ChevronLeft, ChevronRight, ArrowUpRight} from 'lucide-react'
import {Button} from './ui/button'

export function ShopSection({title, path, children, wide = false}: {
  title: string
  path: string
  children: ReactNode
  wide?: boolean
}) {
  const id = useId()
  const rail = useRef<HTMLDivElement>(null)
  const [edges,setEdges] = useState({start:true,end:true})
  useEffect(()=>{
    const el = rail.current!
    function sync(){
      const start = el.scrollLeft <= 1
      const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1
      setEdges(prev=>prev.start===start && prev.end===end ? prev : {start,end})
    }
    const observer = new ResizeObserver(sync)
    observer.observe(el)
    el.addEventListener('scroll',sync)
    sync()
    return ()=>{observer.disconnect(); el.removeEventListener('scroll',sync)}
  },[children])

  function move(direction: number) {
    const el = rail.current!
    const steps = Array.from(el.children, child=>child.getBoundingClientRect().left - el.getBoundingClientRect().left)
    const delta = direction > 0 ? steps.find(x=>x>1) : steps.reverse().find(x=>x< -1)
    el.scrollBy({left:delta ?? direction*el.clientWidth, behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
  }
  return <section aria-label={title} className="min-w-0 space-y-2">
    <div className="flex items-center justify-between gap-2">
      <h2 className="font-display text-lg font-semibold tracking-tight">{title}</h2>
      <div className="flex shrink-0 items-center gap-2">
        <a href={'#exhibitor/exclusives/'+path} data-section={path} aria-label={'View all '+title}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-medium hover:underline focus-visible:ring-2">
          View all <ArrowUpRight size={16} aria-hidden="true"/>
        </a>
        {!(edges.start && edges.end) && <div className="hidden gap-2 sm:flex">
          <Button variant="outline" size="icon" className="rounded-full" aria-label={'Previous '+title}
            aria-controls={id} disabled={edges.start} onClick={()=>move(-1)}><ChevronLeft size={18}/></Button>
          <Button variant="outline" size="icon" className="rounded-full" aria-label={'Next '+title}
            aria-controls={id} disabled={edges.end} onClick={()=>move(1)}><ChevronRight size={18}/></Button>
        </div>}
      </div>
    </div>
    <div id={id} ref={rail} tabIndex={0} role="group" aria-label={title+' carousel'}
      onKeyDown={event=>{
        if(event.target!==event.currentTarget || !['ArrowLeft','ArrowRight'].includes(event.key)) return
        event.preventDefault()
        move(event.key==='ArrowRight'?1:-1)
      }}
      className={'shop-rail grid grid-flow-col gap-4 overflow-x-auto snap-x snap-mandatory overscroll-x-contain rounded-2xl focus-visible:ring-2 '+(wide?'shop-rail-wide':'')}>
      {children}
    </div>
  </section>
}
