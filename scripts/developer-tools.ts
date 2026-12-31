import type {Plugin} from 'vite'
import {readFileSync} from 'node:fs'
import {userInfo} from 'node:os'
import {resolve} from 'node:path'

// Local workstation opt-in. This grants no Firebase permissions.
export function developerTools():Plugin {
  return {
    name:'kapt-workstation-tools',apply:'serve',
    configureServer(server){
      server.middlewares.use('/__kapt_dev',(req,res)=>{
        res.setHeader('Cache-Control','no-store')
        res.setHeader('Content-Type','application/json')
        const deny=()=>{res.statusCode=403;res.end('{}')}
        if(req.method!=='POST'||req.headers.host!=='localhost:3000'||
          req.headers.origin!=='http://localhost:3000'||req.headers['sec-fetch-site']!=='same-origin'||
          !['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress||''))return deny()
        try {
          const file=(path:string)=>readFileSync(resolve(server.config.root,path),'utf8')
          if(file('.env.kapt-workstation').trim()!==userInfo().username)return deny()
          const tracker=req.url==='/tracker'?file('docs/KAPT-DEVELOPMENT-TRACKER.md'):undefined
          res.end(JSON.stringify({allowed:true,tracker}))
        }catch{return deny()}
      })
    }
  }
}
