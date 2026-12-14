export const palette={
 canvas:'#F6F6F6',surface:'#FFFFFF',panel:'#F6F6F6',ink:'#1C1B18',muted:'#60605D',line:'#E8E8E6',primary:'#201F1B',inverse:'#FFFFFF',accent:'#ED592B',sunrise:'#F99361',sunset:'#E95226',success:'#197B4B',positive:'#EAF9EF',danger:'#A13A40',negative:'#FDEEEF',warning:'#93670B',inactive:'#737370'
}
export const nightPalette:typeof palette={...palette,canvas:'#121210',surface:'#1E1E1C',panel:'#292927',ink:'#FAF9F6',muted:'#BDBDB8',line:'#393936',primary:'#F6F5F0',inverse:'#1B1A18',accent:'#FF8153',success:'#7DE3A7',positive:'#173B29',danger:'#FF9FA3',negative:'#422729',warning:'#FFD66B',inactive:'#B0AEA7'}

export const brand = {black:'#000000',white:'#FFFFFF'}
function surface(p:typeof palette, night=false) {
  return {
    ...p, page:p.canvas, active:p.primary, contrast:p.inverse, hover:p.line,
    subtle:p.muted, fill:p.accent, link:night?'#FF996D':'#A63814',
    successSoft:p.positive, dangerSoft:p.negative,
    warningSoft:night?'#483612':'#FFF4D8',info:p.muted,infoSoft:p.panel
  }
}
export const light=surface(palette)
export const dark=surface(nightPalette,true)
// Size, weight and line height. All screens inherit the same font family.
export const scale = {
  Greeting: [36,600,1.2], Heading: [18,500,1.3], Stat: [32,500,1.18],
  Body: [16,400,1.5], Label: [14,400,1.45], Header: [13,500,1.4], Caption: [12,400,1.4],
}
export const radii = {card:24,panel:16,input:12,pill:999}
export const spaces = [4,8,12,16,24,32]
export const gradients = {
  featured:'linear-gradient(170deg,var(--ds-sunrise),var(--ds-sunset) 92%)',
  graphite:'linear-gradient(175deg,#363531,#1C1B17 70%)'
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
