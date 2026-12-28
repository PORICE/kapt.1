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
    successSoft:`var(--ds2-color-confirmed, ${p.positive})`,
    dangerSoft:`var(--ds2-color-overdue, ${p.negative})`,
    warningSoft:`var(--ds2-color-waiting, ${p.panel})`,
    info:p.muted, infoSoft:`var(--ds2-color-informational, ${p.panel})`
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
  const dsValues = Object.fromEntries(Object.entries(values).map(([k, v]) => ['--ds-' + k, v]))
  // Design System 2 tokens. These are additive. Existing components still use
  // the --ds-* tokens above, so KAPT values remain the active fallback.
  const ds2Values: Record<string, string> = {
    '--ds2-color-sunshine': '#FFDB61',
    '--ds2-color-charcoal': '#2F2F2F',
    '--ds2-color-primary-text': '#171716',
    '--ds2-color-secondary-text': '#62625E',
    '--ds2-color-cool-mist': '#E3E5E7',
    '--ds2-color-warm-light': '#FFEDAA',
    '--ds2-color-ivory': '#FFF3C7',
    '--ds2-color-canvas-base': '#F9F5DF',
    '--ds2-color-outer-backdrop': '#A6ADB8',
    '--ds2-color-white': '#FFFFFF',
    '--ds2-color-confirmed': '#E2F5DF',
    '--ds2-color-pending': '#ECECEC',
    '--ds2-color-panel-fill': '#FFFFFFA6',
    '--ds2-color-field': '#2F2F2F0D',
    '--ds2-color-success': '#E2F5DF',
    '--ds2-color-success-text': '#20572B',
    '--ds2-color-waiting': '#FFF1C5',
    '--ds2-color-waiting-text': '#724B00',
    '--ds2-color-overdue': '#FFE7E3',
    '--ds2-color-overdue-text': '#932D23',
    '--ds2-color-informational': '#E6EFFF',
    '--ds2-color-informational-text': '#214B93',
    '--ds2-font-family': '"Urbanist Variable", system-ui, sans-serif',
    '--ds2-font-typeface-size': '32px',
    '--ds2-font-typeface-weight': '450',
    '--ds2-font-page-heading-size': '48px',
    '--ds2-font-page-heading-weight': '450',
    '--ds2-font-metric-size': '64px',
    '--ds2-font-metric-weight': '300',
    '--ds2-font-card-number-size': '36px',
    '--ds2-font-card-number-weight': '350',
    '--ds2-font-card-title-size': '22px',
    '--ds2-font-card-title-weight': '500',
    '--ds2-font-body-size': '15px',
    '--ds2-font-body-weight': '500',
    '--ds2-font-body-line-height': '1.35',
    '--ds2-font-caption-size': '13px',
    '--ds2-font-caption-weight': '500',
    '--ds2-space-1': '4px',
    '--ds2-space-2': '8px',
    '--ds2-space-3': '12px',
    '--ds2-space-4': '16px',
    '--ds2-space-6': '24px',
    '--ds2-space-8': '32px',
    '--ds2-radius-card-min': '22px',
    '--ds2-radius-card-max': '36px',
    '--ds2-radius-card': 'clamp(22px, 2vw, 36px)',
    '--ds2-radius-inner': '14px',
    '--ds2-radius-pill': '999px',
    '--ds2-radius-field': '24px',
    '--ds2-shadow-frame': '0 40px 60px -32px #14172188',
    '--ds2-icon-size-min': '16px',
    '--ds2-icon-size-max': '22px',
    '--ds2-icon-stroke': '1.5',
    '--ds2-button-primary': '#2F2F2F',
    '--ds2-button-secondary': '#FFFFFFA6',
    '--ds2-button-selection': '#FFDB61',
    '--ds2-focus-offset': '2px',
    '--ds2-focus-width': '3px',
    '--ds2-focus-color': '#855200',
    '--ds2-nav-current': '#2F2F2F',
    '--ds2-nav-capsule-radius': '999px',
    '--ds2-brand-border': '1px solid #3338',
    '--ds2-brand-radius': '100px',
    '--ds2-brand-padding': '6px 14px',
    '--ds2-brand-font-size': '24px',
    '--ds2-motion-duration-feedback': '90ms',
    '--ds2-motion-duration-panel': '140ms',
    '--ds2-motion-duration-reveal': '160ms',
    '--ds2-motion-ease': 'cubic-bezier(.22,1,.36,1)',
    '--ds2-motion-spring-duration': '140ms',
    '--ds2-motion-spring-bounce': '.05',
  }
  return {...dsValues, ...ds2Values} as React.CSSProperties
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

// Approved Design System 2 values. These are additive and do not replace the
// KAPT tokens above.
export const designSystem2 = {
  color: {
    sunshine: '#FFDB61',
    charcoal: '#2F2F2F',
    primaryText: '#171716',
    secondaryText: '#62625E',
    coolMist: '#E3E5E7',
    warmLight: '#FFEDAA',
    ivory: '#FFF3C7',
    canvasBase: '#F9F5DF',
    outerBackdrop: '#A6ADB8',
    white: '#FFFFFF',
    confirmed: '#E2F5DF',
    pending: '#ECECEC',
    panelFill: '#FFFFFFA6',
    field: '#2F2F2F0D',
    success: '#E2F5DF',
    successText: '#20572B',
    waiting: '#FFF1C5',
    waitingText: '#724B00',
    overdue: '#FFE7E3',
    overdueText: '#932D23',
    informational: '#E6EFFF',
    informationalText: '#214B93',
  },
  type: {
    typeface: {family: 'Urbanist Variable', size: 32, weight: 450},
    pageHeading: {text: 'Welcome in, Ayesha', size: 48, weight: 450},
    metric: {text: '203', size: 64, weight: 300},
    cardNumber: {text: '02:35', size: 36, weight: 350},
    cardTitle: {text: 'Exhibitor activity', size: 22, weight: 500},
    body: {text: 'The exhibition opens in April.', size: 15, weight: 500, lineHeight: 1.35},
    caption: {text: 'Hall A · Stand C14', size: 13, weight: 500},
  },
  spacing: [4, 8, 12, 16, 24, 32],
  radius: {
    cardMin: 22,
    cardMax: 36,
    card: 'clamp(22px, 2vw, 36px)',
    inner: 14,
    pill: 999,
    field: 24,
  },
  shadow: {
    frame: '0 40px 60px -32px #14172188',
  },
  icon: {
    min: 16,
    max: 22,
    stroke: 1.5,
  },
  button: {
    primary: '#2F2F2F',
    secondary: '#FFFFFFA6',
    selection: '#FFDB61',
  },
  focus: {
    offset: 2,
    width: 3,
    color: '#855200',
  },
  navigation: {
    current: '#2F2F2F',
    capsuleRadius: 999,
  },
  brand: {
    border: '1px solid #3338',
    radius: 100,
    padding: '6px 14px',
    fontSize: 24,
  },
  motion: {
    feedback: 90,
    panel: 140,
    reveal: 160,
    ease: 'cubic-bezier(.22,1,.36,1)',
    spring: { duration: 140, bounce: 0.05 },
  },
  wash: 'radial-gradient(ellipse at 95% 42%, #FFEDAA, transparent 48%), radial-gradient(ellipse at 14% 110%, #FFF3C7, transparent 56%), linear-gradient(125deg, #E3E5E7 30%, #F9F5DF)',
} as const
