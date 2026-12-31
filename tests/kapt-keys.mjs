import assert from 'node:assert/strict'
import {generateKey,normalizeKey,fingerprint} from '../care/license-keys.mjs'

const keys = Array.from({length:300},generateKey)
assert.equal(new Set(keys).size,300)
for(const key of keys){
  assert.match(key,/^KAPT(?:-[A-HJ-NP-Z2-9]{5}){6}$/)
  assert.equal(normalizeKey(key.toLowerCase().replaceAll('-',' ')),key)
  assert.equal(fingerprint(key.slice(5)),fingerprint(key))
}
for(const invalid of ['KAPT-7XF92-MK4QP-8HW3D-T6YNP-5RC9V-2BJ7K',null,'0'.repeat(30),'A'.repeat(31),'']) {
  assert.throws(()=>normalizeKey(invalid))
}
console.log('PASS key format, uniqueness, paste and sample rejection')
