import {createHash,randomInt} from 'node:crypto'

const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
const sample = 'KAPT-7XF92-MK4QP-8HW3D-T6YNP-5RC9V-2BJ7K'
const format = body => 'KAPT-' + body.match(/.{5}/g).join('-')

export function generateKey() {
  let key
  do {
    key = format(Array.from({length:30},()=>alphabet[randomInt(alphabet.length)]).join(''))
  } while (key === sample)
  return key
}

export function normalizeKey(input) {
  if (typeof input !== 'string' || input.length>128 || /[^a-z0-9\s-]/i.test(input)) throw Error('Invalid key')
  const text = input.toUpperCase().replace(/[\s-]/g,'')
  const body = text.length===34 && text.startsWith('KAPT') ? text.slice(4) : text
  if (body.length !== 30 || [...body].some(c=>!alphabet.includes(c))) throw Error('Invalid key')
  const key = format(body)
  if (key===sample) throw Error('Invalid key')
  return key
}

export function fingerprint(input) {
  return createHash('sha256').update(normalizeKey(input)).digest('hex')
}
