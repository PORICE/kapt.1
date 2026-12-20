import {createRoot} from 'react-dom/client'
import {flushSync} from 'react-dom'
import {GlassSlideToConfirm} from '../vendor/liquid-glass/glass-slide-to-confirm'
import {pullPage,sweepFrom,sweepPage} from '../vendor/liquid-glass/glass-sweep'
import {getGlassEngine} from '../vendor/liquid-glass/engine'

const frame = () => new Promise<number>(resolve => requestAnimationFrame(resolve))
const pause = (ms:number) => new Promise<void>(resolve=>setTimeout(resolve,ms))

// The application is mounted exactly once. Only this independent entry layer goes away.
export async function prepare(cover: HTMLElement) {
  const app = document.getElementById('root')!
  const welcome = document.getElementById('launch-slider')!
  const meter = document.getElementById('launch-progress')!
  const retry = document.getElementById('launch-retry')!
  const copy = document.getElementById('launch-copy')!
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const controller = new AbortController()
  let target=12, shown=0, last=performance.now(), raf=0
  function count(time:number) {
    const dt=Math.max(1,time-last)
    last=time
    shown=reduced.matches ? target : shown+(target-shown)*(1-Math.exp(-dt/72))
    if(target-shown<0.7) shown=target
    meter.textContent=Math.floor(shown)+'%'
    raf=shown<target ? requestAnimationFrame(count) : 0
  }
  function progress(n:number){
    target=Math.max(target,n)
    if(!raf) raf=requestAnimationFrame(count)
  }
  progress(12)
  const font=document.fonts.load('500 48px "Geist Variable"').catch(()=>[])
  const root=createRoot(welcome)
  let opening=false, opened=false
  let stopPull=()=>{}
  let rescue=0
  const reveal=()=>{
    if(opened) return
    opened=true
    clearTimeout(rescue)
    controller.abort()
    stopPull()
    root.unmount()
    cover.remove()
    app.inert=false
    const focus=app.querySelector<HTMLElement>('[role="dialog"] button, main')
    focus?.focus({preventScroll:true})
    performance.mark('kapt-open')
  }
  const open=async()=>{
    if(opening || !cover.hasAttribute('data-welcome')) return
    opening=true
    const slider=welcome.querySelector('[role="slider"]')
    rescue=window.setTimeout(reveal,4000)
    if(slider && !reduced.matches) {
      try {
        if(sweepPage({...sweepFrom(slider,'left'),work:Promise.resolve(),change:reveal})) return
      } catch { /* Unsupported view transitions still open the mounted application. */ }
    }
    window.setTimeout(reveal,reduced.matches ? 0 : 180)
  }
  // Prevent global workspace keyboard shortcuts leaking through the inert root.
  document.addEventListener('keydown',event=>{
    if(!welcome.contains(event.target as Node)) event.stopPropagation()
  },{capture:true,signal:controller.signal})
  welcome.addEventListener('keydown',event=>event.stopPropagation(),{signal:controller.signal})
  await frame()
  try { getGlassEngine() } catch { /* Component CSS fallback */ }
  progress(26)
  flushSync(()=>root.render(<>
    <h1>Welcome to KAPT</h1>
    <div data-sweep-keep="">
      <GlassSlideToConfirm size="lg" fill fillClassName="bg-primary text-white" onConfirm={open}
        shimmer={!reduced.matches} successLabel="Opening">Slide to open your space</GlassSlideToConfirm>
    </div>
  </>))
  await font
  progress(39)
  let stable=0, previous='', start=0
  while(stable<3) {
    const shell=app.querySelector<HTMLElement>('[data-session="ready"]')
    const main=shell?.querySelector('main')
    if(shell) progress(58)
    if(!main || main.querySelector('.kapt-skeleton,[data-loading-layout],[role="status"][aria-label^="Loading"]')) {
      stable=0
      await pause(65)
      continue
    }
    progress(78)
    await document.fonts.ready
    const now=await frame()
    const rect=main.getBoundingClientRect()
    const key=[shell?.dataset.page,rect.width,rect.height,main.childElementCount].join('/')
    if(key!==previous) {stable=0;previous=key;start=now}
    // Off-screen hosts and unsupported materials use the already painted CSS surface.
    const hosts=Array.from(app.querySelectorAll<HTMLElement>('[data-glass-host]')).filter(host=>{
      if(!host.querySelector(':scope > canvas')) return false
      const box=host.getBoundingClientRect()
      return box.width && box.height && box.bottom>0 && box.top<innerHeight
    })
    if(hosts.some(host=>!host.hasAttribute('data-glass-ready')) && now-start<1800) continue
    if(rect.width && rect.height) stable++
    progress(94)
  }
  clearTimeout((window as Window & {kaptBootTimer?:number}).kaptBootTimer)
  retry.hidden=true
  if(app.querySelector('[data-load-failure]')) {
    copy.textContent='Your space could not load.'
    retry.hidden=false
    retry.focus()
    return
  }
  progress(100)
  while(shown<100) await frame()
  performance.mark('kapt-prepared')
  if(!reduced.matches) await pause(120)
  welcome.inert=false
  cover.setAttribute('data-welcome','')
  const slider=welcome.querySelector<HTMLElement>('[role="slider"]')!
  slider.focus({preventScroll:true})
  if(!reduced.matches) stopPull=pullPage(slider,'left')
}
