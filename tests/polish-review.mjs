import {copyFileSync,existsSync,writeFileSync} from 'node:fs'
const sections=[
 ['shared','Welcome','Separate staff sign-in links keep employee access out of public registration.'],
 ['visitor','Visitor','A shorter stand introduction brings the form into view. Consent is highlighted and errors identify the field to fix.'],
 ['exhibitor','Exhibitor','Clearer invitation details, step position and save confirmation.'],
 ['organiser','Organiser','A role label and visible progress from the first step. The phone preview loads on demand.'],
 ['partner','Partner','Stronger text contrast and clearer setup progress. The phone preview loads on demand.'],
 ['admin','Super Admin','The verified owner enters a private six-digit code before reviewing requests on Overview.'],
 ['sales','Sales','An assigned salesperson must request owner approval, then enter the code.'],
 ['care','Customer Care','Active support staff need approval and a code. Customers can still submit their own tickets.']
]
const small=process.argv.includes('--mobile')
const size=small?'mobile':'desktop'
const page=small?'polish-mobile':'polish-desktop'
const link=small?'polish-desktop':'polish-mobile'
let html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>KAPT · Onboarding comparison</title>'
html+='<style>body{margin:auto;max-width:1550px;padding:24px;background:#f2f6fc;color:#11284b;font:16px/1.5 system-ui}nav{display:flex;gap:12px;flex-wrap:wrap}a{color:#134acb}h1,h2{letter-spacing:-.04em;margin-bottom:8px}h2{margin-top:44px}section{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}figure{margin:0}img{display:block;width:100%;border-radius:16px}figcaption{padding:12px 0;font-weight:600}.mobile{max-width:820px;margin:auto}@media(max-width:700px){section{grid-template-columns:1fr}}</style>'
html+='<main class="'+size+'"><b>kapt.</b><h1>Onboarding · '+(small?'Mobile':'Desktop')+'</h1><a href="'+link+'.html">Switch to '+(small?'desktop':'mobile')+'</a><p>Local test accounts · '+(small?'390 × 844, emulated':'1440 × 940')+' · Select a screenshot to enlarge.</p><nav>'
for(const [key,title] of sections)html+='<a href="#'+key+'">'+title+'</a>'
html+='</nav>'
for(const [key,title,description] of sections){
 html+='<h2 id="'+key+'">'+title+'</h2><p>'+description+'</p><section>'
 for(const state of ['before','after']){
  const file='polish-'+state+'-'+key+'-'+size+'.png'
  if(state==='after'&&['exhibitor','organiser','partner'].includes(key))copyFileSync('build/'+key+'-after-'+size+'.png','build/'+file)
  if(!existsSync('build/'+file))throw Error('Missing '+file)
  html+='<figure><figcaption>'+(state==='before'?'Before':'After')+'</figcaption><a href="'+file+'"><img src="'+file+'" alt="'+title+' '+state+' '+size+'"></a></figure>'
 }
 html+='</section>'
}
writeFileSync('build/'+page+'.html',html+'</main></html>')
