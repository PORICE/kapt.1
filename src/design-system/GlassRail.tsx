import {useLayoutEffect,useRef,type ReactNode} from 'react'
import {GlassLayer} from '../../vendor/liquid-glass/glass-layer'
import {useGlass,ChromeGlass} from './Glass'
import {useMotionPreference} from '../components/motion/useMotionPreference'

// Keep buttons stationary. A single lens follows the pointer without rerendering the shell.
export function GlassRail({children,className,current}:{children:ReactNode;className:string;current:string|undefined}) {
  const rail=useRef<HTMLElement>(null)
  const lens=useRef<HTMLDivElement>(null)
  const glass=useGlass(true)
  const reduced=useMotionPreference()
  useLayoutEffect(()=>{
    const nav=rail.current!,pill=lens.current!
    const items=Array.from(nav.querySelectorAll<HTMLButtonElement>('button[aria-label]:not(:disabled)'))
    const selected=items.find(b=>b.getAttribute('aria-current')==='page')
    if(!selected){pill.hidden=true;return}
    let y=pill.hidden || !pill.style.transform ? NaN : Number(pill.dataset.y)
    let goal=0,velocity=0,frame=0,prior=0,hold=0,blockUntil=0
    let start=0,offset=0,id=-1,drag=false,touch=false,armed=false,right=false
    let nearest: HTMLButtonElement|undefined
    const center=(b:HTMLElement)=>b.offsetTop+(b.offsetHeight-pill.offsetHeight)/2
    function draw(now:number){
      const dt=Math.min(32,now-prior || 16)/1000
      prior=now
      velocity+=(goal-y)*(drag?1600:780)*dt
      velocity*=Math.exp(-(drag?40:33)*dt)
      y+=velocity*dt
      if(reduced || (Math.abs(goal-y)<.15 && Math.abs(velocity)<3)){y=goal;velocity=0}
      const stretch=reduced || !drag ?0:Math.min(.04,Math.abs(velocity)/12000)
      pill.style.transform='translate3d(0,'+y+'px,0) scale('+(1+(drag && !reduced ? .02:0))+','+(1+stretch+(drag && !reduced ? .04:0))+')'
      pill.dataset.y=String(y)
      if(glass) pill.dispatchEvent(new Event('glass-measure'))
      frame=velocity || y!==goal ? requestAnimationFrame(draw):0
    }
    function move(to:number){
      goal=to
      if(!Number.isFinite(y)) y=to
      if(!drag){
        cancelAnimationFrame(frame);frame=0;y=goal;velocity=0
        pill.style.transform='translate3d(0,'+y+'px,0)'
        pill.dataset.y=String(y)
        if(glass) pill.dispatchEvent(new Event('glass-measure'))
        return
      }
      if(!frame){prior=performance.now()-16;frame=requestAnimationFrame(draw)}
    }
    let boxes: {item:HTMLButtonElement;top:number;bottom:number}[]=[]
    let bounds=nav.getBoundingClientRect()
    let limit=0
    function measure(){
      bounds=nav.getBoundingClientRect()
      boxes=items.map(item=>({item,top:item.offsetTop,bottom:item.offsetTop+item.offsetHeight}))
      limit=nav.scrollHeight-pill.offsetHeight
      // On a rail that fits, the browser has no vertical scrolling to arbitrate.
      // On short screens keep normal swipes and claim only held gestures.
      nav.toggleAttribute('data-fits',nav.scrollHeight<=nav.clientHeight)
    }
    function size(){
      if(!selected || !selected.offsetWidth) return
      pill.hidden=false
      pill.style.height=selected.offsetHeight+'px'
      measure()
      if(!drag) move(center(selected))
    }
    size()
    const ro=new ResizeObserver(size)
    ro.observe(nav)
    for(const item of items) ro.observe(item)
    for(const heading of nav.querySelectorAll(':scope > p')) ro.observe(heading)
    const events=new AbortController()
    const {signal}=events
    const cancel=()=>{
      const pointer=id
      id=-1
      clearTimeout(hold)
      if(pointer>=0 && nav.hasPointerCapture(pointer)) nav.releasePointerCapture(pointer)
      delete nav.dataset.dragging
      nearest?.removeAttribute('data-target')
      nearest=undefined
      drag=armed=false
      move(center(selected))
    }
    nav.addEventListener('pointerdown',e=>{
      blockUntil=0
      if(!e.isPrimary || id!==-1 || ![0,2].includes(e.button) || !selected.contains(e.target as Node)) return
      id=e.pointerId;right=e.button===2;touch=e.pointerType==='touch';start=e.clientY
      measure()
      offset=start-selected.getBoundingClientRect().top
      armed=!touch
      if(touch) hold=window.setTimeout(()=>{armed=true},220)
    },{signal})
    nav.addEventListener('touchmove',e=>{if(armed && touch && id!==-1 && e.cancelable)e.preventDefault()},{passive:false,signal})
    const hit=(e:PointerEvent)=>{
      if(e.clientX<bounds.left || e.clientX>bounds.right || e.clientY<bounds.top || e.clientY>bounds.bottom) return
      const local=e.clientY-bounds.top+nav.scrollTop
      return boxes.find(box=>local>=box.top && local<=box.bottom)?.item
    }
    window.addEventListener('pointermove',e=>{
      if(id!==e.pointerId) return
      if(!drag && Math.abs(e.clientY-start)<5)return
      if(!armed){cancel();return}
      if(!drag){drag=true;nav.setPointerCapture(id);nav.dataset.dragging=''}
      const next=hit(e)
      if(next!==nearest){nearest?.removeAttribute('data-target');nearest=next;nearest?.setAttribute('data-target','')}
      move(Math.max(0,Math.min(limit,e.clientY-bounds.top+nav.scrollTop-offset)))
    },{signal})
    window.addEventListener('pointerup',e=>{
      if(id!==e.pointerId)return
      const target=drag && hit(e)
      if(drag) blockUntil=performance.now()+400
      cancel()
      if(target && target!==selected) target.click()
    },{signal})
    nav.addEventListener('click',e=>{
      if(e.detail && performance.now()<blockUntil){e.preventDefault();e.stopImmediatePropagation();blockUntil=0}
    },{capture:true,signal})
    nav.addEventListener('contextmenu',e=>{
      if((right && (drag || performance.now()<blockUntil)) || (touch && armed && id!==-1))e.preventDefault()
    },{signal})
    nav.addEventListener('keydown',e=>{
      if(e.key==='Escape' && drag){cancel();return}
      const index=items.indexOf(e.target as HTMLButtonElement)
      if(index<0)return
      const to=({ArrowDown:(index+1)%items.length,ArrowUp:(index+items.length-1)%items.length,Home:0,End:items.length-1} as Record<string,number>)[e.key]
      if(to!==undefined){e.preventDefault();items[to].focus()}
    },{signal})
    window.addEventListener('pointercancel',e=>{if(id===e.pointerId)cancel()},{signal})
    nav.addEventListener('lostpointercapture',e=>{if(e.target===nav && id===e.pointerId)cancel()},{signal})
    window.addEventListener('blur',cancel,{signal})
    return ()=>{events.abort();ro.disconnect();cancelAnimationFrame(frame);clearTimeout(hold);delete nav.dataset.dragging;nearest?.removeAttribute('data-target')}
  },[current,glass,reduced])
  return <nav ref={rail} data-glass-host="" aria-label="Dashboard modules" className={'kapt-rail '+className}>
    <ChromeGlass/>
    <div ref={lens} data-glass-host="" className="kapt-lens" aria-hidden="true">
      {glass && <GlassLayer material="tinted" tint={.91} blur={1} swell={false} optics={{refraction:1.12}}/>}
    </div>
    {children}
  </nav>
}
