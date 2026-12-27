import {readFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
const manifest=JSON.parse(readFileSync('dist/.vite/manifest.json'))
const chunks=new Set()
function add(key){
 if(chunks.has(key))return
 chunks.add(key)
 for(const dep of manifest[key].imports||[])add(dep)
}
for(const key of ['index.html','src/Launch.tsx','src/pages/visitor/Stand.tsx'])if(manifest[key])add(key)
if(!chunks.has('src/pages/visitor/Stand.tsx'))throw Error('Missing stand bundle')
let total=0
for(const key of chunks){
 const n=gzipSync(readFileSync('dist/'+manifest[key].file)).length
 console.log(key,n)
 total+=n
}
console.log('Stand initial JS gzip bytes',total)
