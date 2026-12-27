import {writeFileSync,existsSync} from 'node:fs'
let html=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>KAPT · Workspace reveal</title><style>
body{margin:auto;max-width:1440px;padding:24px;background:#f3f7fd;color:#142949;font:16px system-ui}
nav{display:flex;flex-wrap:wrap;gap:16px}a{color:#124ec5}h2{margin-top:48px;text-transform:capitalize}
section{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
figure{margin:0}img{display:block;width:100%;border-radius:16px}figcaption{padding:12px 0;font-weight:600}
.mobile{max-width:820px;margin:auto}@media(max-width:700px){section{grid-template-columns:1fr}}
</style><h1>Workspace reveal</h1><p>Previously, Open workspace went straight from the setup summary to the dashboard. Now the first visit checks your workspace and opens it with a slide or tap. Select any screenshot to enlarge it.</p>`
let nav=''
for(const role of ['exhibitor','organiser','partner'])for(const size of ['desktop','mobile']){
 nav+='<a href="#'+role+'-'+size+'">'+role+' · '+size+'</a>'
 html+='<h2 id="'+role+'-'+size+'">'+role+' · '+size+'</h2><section class="'+size+'">'
 for(const state of ['before','after']){
   const file='reveal-'+state+'-'+role+'-'+size+'.png'
   if(!existsSync('build/'+file))throw Error('Missing '+file)
   html+='<figure><figcaption>'+(state==='before'?'Before · Setup summary':'After · First dashboard entry')+'</figcaption><a href="'+file+'"><img src="'+file+'" alt="'+role+' '+state+' '+size+'"></a></figure>'
 }
 html+='</section>'
}
writeFileSync('build/workspace-reveal.html',html.replace('</p>','</p><nav>'+nav+'</nav>')+'</html>')
