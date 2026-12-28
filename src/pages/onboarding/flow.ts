import { normaliseUrl } from '../../utils/format'
import { getTenantProfile } from '../../tenant/tenantProfile'

export const roles = {
  exhibitor: ['Exhibitor', 'Collect leads, book meetings and prepare your stand.'],
  organiser: ['Organiser', 'Create exhibitions and coordinate your exhibitors.'],
  partner: ['Partner', 'Offer services and manage exhibition projects.'],
} as const
export type Role = keyof typeof roles
export const isRole = (v: unknown): v is Role => typeof v === 'string' && Object.hasOwn(roles, v)
export const roleKeys = Object.keys(roles) as Role[]
export const fields = {
  displayName: ['Full name', 'name', 80],
  organisationName: ['Organisation name', 'organization', 120],
  country: ['Country', 'country-name', 80],
  phone: ['Phone', 'tel', 40],
  website: ['Website', 'url', 200],
  serviceLocations: ['Service locations', 'off', 240],
} as const
export type Field = keyof typeof fields
export type Draft = Record<Field,string> & { selectedRole: Role | '' }
export function readFields(source: Partial<Draft>): Draft {
  const result = {selectedRole: isRole(source.selectedRole) ? source.selectedRole : ''} as Draft
  for (const key of Object.keys(fields) as Field[]) {
    const value = source[key]
    result[key] = typeof value === 'string' ? value.slice(0,fields[key][2]) : ''
  }
  return result
}
export function validate(key: Field, raw: string) {
  const value = raw.trim()
  if ((key === 'displayName' || key === 'organisationName') && value.length < 2) return 'Enter at least two characters.'
  if (key === 'country' && !value) return 'Enter your country.'
  if (key === 'phone' && value && !/^[+]?[0-9][0-9\s().-]{5,29}$/.test(value)) return 'Check the phone number and country code.'
  if (key === 'website' && value && (!normaliseUrl(value) || normaliseUrl(value)!.length > 200)) return 'Enter a website such as example.com.'
  return ''
}

export type StepId = 'role' | 'personal' | 'business' | 'extras' | 'review'
export interface Step {
  id: StepId
  title: string
  hint: string
  keys: Field[]
  optional?: boolean
}
export function flow(role: Draft['selectedRole']): Step[] {
  return [
    {id:'role',title:`How will you use ${getTenantProfile().name}?`,hint:'Choose the experience that fits you best.',keys:[]},
    {id:'personal',title:'First, let’s meet you.',hint:'This is the name people will see in your workspace.',keys:['displayName']},
    {id:'business',title:role === 'organiser' ? 'Introduce your organisation.' : 'Introduce your business.',hint:'We’ll use these details to personalise your workspace.',keys:['organisationName','country']},
    {id:'extras',title:'Add contact details.',hint:'You can skip this and finish later.',optional:true,keys:role === 'partner' ? ['phone','website','serviceLocations'] : ['phone','website']},
    {id:'review',title:'Check your details.',hint:'Nothing will be published or sent to other users.',keys:[]},
  ]
}
export function incomplete(step: Step, data: Draft) {
  if (step.id === 'role') return !data.selectedRole
  return step.id === 'review' || step.keys.some(k => validate(k,data[k]))
}
export function resume(data: Draft) {
  return flow(data.selectedRole).find(s => incomplete(s,data))!.id
}
