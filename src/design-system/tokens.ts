export const palette={
 canvas:'#EFEFED',surface:'#FCFCFB',panel:'#EAEAE7',ink:'#121212',muted:'#4F4F4C',line:'#DADAD7',
 primary:'#121212',inverse:'#FFFFFF',accent:'#2455EE',sunrise:'#292929',sunset:'#111111',
 success:'#30302F',positive:'#E8E8E5',danger:'#862E31',negative:'#F7EDED',warning:'#565650',inactive:'#636360'
}
export const brand = {black:'#000000',white:'#FFFFFF'}
function surface(p:typeof palette) {
  return {
    ...p, page:p.canvas, active:p.primary, contrast:p.inverse, hover:p.line,
    subtle:p.muted, fill:p.accent, link:p.accent,
    successSoft:`var(--ds2-color-confirmed)`,
    dangerSoft:`var(--ds2-color-overdue)`,
    warningSoft:`var(--ds2-color-waiting)`,
    info:p.muted, infoSoft:`var(--ds2-color-informational)`
  }
}
export const light=surface(palette)
// Size, weight and line height. All screens inherit the same font family.
export const scale = {
  Greeting: [36,600,1.2], Heading: [18,500,1.3], Stat: [32,500,1.18],
  Body: [16,400,1.5], Label: [14,400,1.45], Header: [13,500,1.4], Caption: [12,400,1.4],
}
export const radii = {card:22,panel:16,input:14,pill:999}
export const spaces = [4,8,12,16,24,32]
export const gradients = {
  featured:'linear-gradient(170deg,var(--ds-sunrise),var(--ds-sunset) 92%)',
  graphite:'linear-gradient(175deg,#292929,#121212 70%)'
}
export function variables(mode:typeof light) {
  const values: Record<string,string> = {...brand,...mode,...gradients}
  for(const step of spaces) values['s'+step]=step+'px'
  for(const [key,val] of Object.entries(radii)) values['r'+key]=val+'px'
  for(const [key,[size,weight,leading]] of Object.entries(scale)) {
    values["size"+key]=size+"px"
    values[key]=weight+' '+size+'px/'+leading+' var(--font-body)'
  }
  return Object.fromEntries(Object.entries(values).map(([k,v])=>['--ds-'+k,v])) as React.CSSProperties
}

// Fixed artwork and saved exhibition defaults do not change with UI mode.
export const palettes = [
  ['#f7cc9e','#df7646','#6e302d','#351d2d'],
  ['#cbe6e9','#79adaf','#276373','#113644'],
  ['#e2ddfc','#a198d9','#615992','#322c51'],
  ['#e3e8bd','#acba73','#567151','#203f3d'],
] as const
export const artwork = { sun:"#fff4ce", skin:["#bd7653","#995039"] }
export const defaultExhibitionColor = "#1D4ED8"
