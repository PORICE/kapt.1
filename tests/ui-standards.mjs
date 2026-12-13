import assert from 'node:assert/strict'
import {readdirSync, readFileSync} from 'node:fs'
import {build} from 'esbuild'

const spacing = new Set([1,2,3,4,6,8])
const css = readFileSync('src/index.css','utf8')
for (const step of spacing) assert.ok(css.includes('--spacing-'+step+': '+step*4+'px;'))
const errors = []
for (const file of readdirSync('src',{recursive:true}).filter(f=>f.endsWith('.tsx'))) {
  const source = readFileSync('src/'+file,'utf8')
  const gaps = new Set()
  for (const [,property,value] of source.matchAll(/(?:^|[\s"'`:])-?([mp][xytrblse]?|gap(?:-[xy])?|space-[xy])-(\d+(?:\.\d+)?|\[[^\]]+\])(?=[\s"'`!]|$)/gm)) {
    if (value==='0'||value.includes('var(')) continue
    if (!spacing.has(Number(value))) errors.push([file,property,value])
    if (/^(gap|space)/.test(property)) gaps.add(value)
  }
  if (gaps.size>3) errors.push([file,'layout gaps',...gaps])
  if (/duration-(?:[3-9]\d\d|\d{4,})\b/.test(source)) errors.push([file,'slow transition'])
}
assert.deepEqual(errors,[])
const result=await build({entryPoints:['src/utils/contact.ts'],write:false,format:'esm'})
const {cleanName,cleanEmail,cleanPhone}=await import('data:text/javascript,'+encodeURIComponent(result.outputFiles[0].text))
assert.equal(cleanName('  Jo   O’Neil  '),'Jo O’Neil')
assert.equal(cleanEmail('  Sales@EXAMPLE.ORG  '),'Sales@example.org')
assert.equal(cleanPhone(' 00 254 (712) 345-678 '),'+254712345678')
assert.equal(cleanPhone('0712 345-678'),'0712345678')
assert.equal(cleanPhone('0712345678 ext 21'),'0712345678 ext 21')
console.log('PASS spacing utilities, component gap counts, duration classes and contact cleanup')
