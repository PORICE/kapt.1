import { roles, type Draft } from './flow'
import { Layers3 } from 'lucide-react'
import { getTenantProfile } from '../../tenant/tenantProfile'

export default function Preview({role,data,stand}:{role:Draft['selectedRole'];data?:Draft;stand?:{logo:string;stand:string;hall:string;sides:string;size:string;type:string}}){
  const name=data?.organisationName?.trim()
  const sides=Number(stand?.sides||2)
  return <>
    <div className="ob-tag"><Layers3 size={16}/> {role?roles[role][0]+' preview':'Workspace preview'}</div>
    <svg className="ob-scene" viewBox="0 0 600 500" role="img" aria-label="Illustrative exhibition pavilion">
      <defs>
        <linearGradient id="ob-blue" x2="1" y2="1"><stop stopColor="#659CFF"/><stop offset="1" stopColor="#1038DD"/></linearGradient>
        <linearGradient id="ob-glass" x2="1" y2=".7"><stop stopColor="white" stopOpacity=".95"/><stop offset="1" stopColor="#BED7FF" stopOpacity=".55"/></linearGradient>
        <linearGradient id="ob-floor" x2=".25" y2="1"><stop stopColor="#9BBCFF"/><stop offset="1" stopColor="white"/></linearGradient>
      </defs>
      <g fill="none" stroke="#fff" opacity=".7">
        {[0,1,2,3,4,5,6].map(i=><path key={i} d={'M'+(20+i*52)+' '+(310-i*26)+'l300 150 M'+(580-i*52)+' '+(310-i*26)+'l-300 150'}/>)}
      </g>
      <path fill="#93B6FC" d="M59 308v14l242 121 242-121v-14Z"/>
      <path fill="url(#ob-floor)" stroke="white" strokeWidth="3" d="M59 308 301 187l242 121-242 121Z"/>
      <path fill="url(#ob-blue)" d="M94 299V150L303 46v150Z"/>
      <g opacity={sides>=3?.15:1}><path fill="#1439B7" d="M303 46 507 148v150L303 196Z"/>
      <path fill="url(#ob-glass)" stroke="white" strokeWidth="2" d="M303 46 507 148v150L303 196Z"/>
      {Array.from({length:10},(_,i)=><path key={i} stroke="white" strokeWidth="3" opacity=".85" d={'M'+(395+i*11)+' '+(92+i*5.5)+'v150'}/>)}
      </g>
      {sides===1&&<path d="M94 299V150l95 48v149Z" fill="url(#ob-glass)" stroke="white"/>}
      <g transform="matrix(1 -.5 0 1 107 224)" fill="white">
        {stand?.logo?<image href={stand.logo} x="40" y="-54" width="100" height="76" />:<text x="91" textAnchor="middle" fontSize={name?Math.min(21,275/Math.min(25,name.length)):42} fontWeight="650">{name ? (name.length>25?name.slice(0,24)+'…':name) : getTenantProfile().wordmark}</text>}
        <rect x="63" y="18" width="56" height="3" rx="1.5" opacity=".6"/>
      </g>
      <path fill="white" d="M76 139 302 26l222 111-21 11L302 48 96 150Z"/>
      <path fill="#C1D9FF" d="M76 139v16l20 10v-15Z"/>
      <path fill="url(#ob-glass)" d="M96 150 302 48l201 100v17L302 65 96 167Z"/>
      <g transform="translate(0 8)">
        <path fill="#CEDFFF" d="M182 293v52l72 36v-52Z"/>
        <path fill="url(#ob-blue)" d="M254 329v52l113-56v-52Z"/>
        <path fill="white" d="M182 293l113-56 72 36-113 56Z"/>
        <path stroke="white" strokeWidth="4" strokeLinecap="round" d="M300 336v-18m0 10 15-16m-12 13 12 6"/>
      </g>
      <g transform="translate(414 272)">
        <path fill="white" d="M-29 0v41a29 13 0 0 0 58 0V0Z"/>
        <ellipse rx="29" ry="13" fill="#B9D4FF"/>
        <path fill="url(#ob-blue)" d="M0 4Q-37-8-33-40Q-3-29 0 4M0 4Q-19-39 5-68Q21-32 0 4M0 4Q0-29 32-34Q28-4 0 4"/>
      </g>
    </svg>
    <div className="ob-caption">
      {stand&&<span>{[stand.hall,stand.stand&&'Stand '+stand.stand,stand.size,stand.type,stand.sides&&stand.sides+' open'].filter(Boolean).join(' · ')}</span>}
      <strong>{name || (role?roles[role][0]+' workspace':'Your exhibition workspace')}</strong>
      <span>{stand?'Illustration only · Not an official floor plan':[data?.displayName,data?.country].filter(Boolean).join(' · ') || 'Illustration only · Not an official floor plan'}</span>
    </div>
  </>
}
