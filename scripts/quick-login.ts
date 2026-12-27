import type { Plugin } from 'vite'
import { readFileSync } from 'node:fs'

// Only the localhost Vite server can issue these short emulator sessions.
// All network targets and recognised identities are fixed here, never supplied by the client.
const staff = new Map([
  ['admin','admin'], ['seller','sales'], ['lead','sales'],
  ['agent','care'], ['manager','care'],
])
export function quickLogin(): Plugin {
  return {
    name:'kapt-local-quick-login',
    apply:'serve',
    configureServer(server) {
      const database = JSON.parse(readFileSync('firebase-applet-config.json','utf8')).firestoreDatabaseId
      server.middlewares.use('/__kapt_preview_session', async (req,res) => {
        res.setHeader('Cache-Control','no-store')
        res.statusCode=403
        if(req.method!=='POST'||req.headers.host!=='localhost:3000'||req.headers.origin!=='http://localhost:3000'||
           !['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress||''))return res.end()
        try {
          const idToken=req.headers.authorization?.match(/^Bearer (.+)$/)?.[1]
          if(!idToken)return res.end()
          const lookup=await fetch('http://127.0.0.1:9198/identitytoolkit.googleapis.com/v1/accounts:lookup?key=demo',{
            method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken})
          })
          if(!lookup.ok)return res.end()
          const account=(await lookup.json()).users?.[0]
          const claims=JSON.parse(Buffer.from(idToken.split('.')[1],'base64url').toString())
          const name=account?.email?.split('@')[0]
          const role=staff.get(name)
          if(!role||account.localId!=='care-preview-'+name||account.email!==name+'@care.example.invalid'||
            !account.emailVerified||claims.aud!=='demo-kapt-local'||claims.sub!==account.localId||!Number.isInteger(claims.auth_time))return res.end()
          const saved=await fetch('http://127.0.0.1:8188/v1/projects/demo-kapt-local/databases/'+database+'/documents/staffSessions/'+account.localId+'_'+role,{
            method:'PATCH',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},
            body:JSON.stringify({fields:{
              email:{stringValue:account.email},method:{stringValue:'local-preview'},
              authTime:{integerValue:String(claims.auth_time)},until:{integerValue:String(Date.now()+3600000)}
            }})
          })
          res.statusCode=saved.ok?204:503
        } catch { res.statusCode=503 }
        res.end()
      })
    }
  }
}
