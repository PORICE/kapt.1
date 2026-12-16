// Exercise the actual invitation, allocation and calendar-export services with no Firebase connection.
import {build} from 'esbuild'
import assert from 'node:assert/strict'
const compiled=await build({
  stdin:{resolveDir:process.cwd(),contents:`
    export {toggleWorkspaceTask,sendExhibitorInvitation,bulkImportInvitations} from './src/firebase/phase2Service'
    export {downloadAppointmentIcs} from './src/firebase/phase4Service'
  `},
  bundle:true,write:false,platform:'node',format:'cjs',
  plugins:[{name:'local-only',setup(b){
    b.onResolve({filter:/^firebase\/firestore$/},()=>({path:'store',namespace:'mock'}))
    b.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:`
      module.exports = {
        serverTimestamp:()=>new Date(), increment:n=>n, writeBatch:()=>globalThis.mockBatch(),
        doc:(_,path,id)=>({path,id}),runTransaction:(_,execute)=>globalThis.mockTransaction(execute)
      }
    `}))
    b.onLoad({filter:/firebase[\\/]config\.ts$/},()=>({contents:"export const db={}, auth={}, OperationType={},handleFirestoreError=e=>{throw e}"}))
  }}]
})
const mod={exports:{}}
new Function('module','exports',compiled.outputFiles[0].text)(mod,mod.exports)
const api=mod.exports
const batch={id:'a',assignedCount:4,licenceQuantity:5,organiserUid:'org',exhibitionId:'test',paymentStatus:'Issued'}
const batches=[{...batch,id:'other',exhibitionId:'elsewhere'},batch,{...batch,id:'b',assignedCount:0}]
const params={exhibition:{id:'test',name:'Sample'},organiserUid:'org',organiserName:'Test',batches}
const row={companyName:'Test company',contactName:'Test',contactEmail:'test@example.invalid',standNumber:'A4'}
let commits=[],stale=false
globalThis.mockTransaction=async execute=>{
  const writes=[]
  await execute({
    get:async ref=>({id:ref.id,data:()=>stale?{...batch,assignedCount:5}:batches.find(b=>b.id===ref.id)}),
    set:(ref,item)=>writes.push({...ref,item}),update:(ref,item)=>writes.push({...ref,item})
  })
  commits.push(writes)
}
await api.sendExhibitorInvitation({...params,...row})
assert.equal(commits[0].length,3)
assert.equal(commits[0].find(w=>w.path==='notifications').item.status,'Logged')
assert.equal(commits[0].find(w=>w.path==='licenceBatches').id,'a')
await api.bulkImportInvitations({...params,rows:[row,row,row]})
assert.deepEqual(commits[1].filter(w=>w.path==='licenceBatches').map(w=>[w.id,w.item.assignedCount]),[['a',1],['b',2]])
stale=true
await assert.rejects(()=>api.sendExhibitorInvitation({...params,...row}),/availability changed/)
assert.equal(commits.length,2)
let ics
globalThis.document={createElement:()=>({click(){}}),body:{appendChild(){},removeChild(){}}}
URL.createObjectURL=blob=>{ics=blob;return 'blob:example'}
api.downloadAppointmentIcs({slotDate:'2030-05-01',slotTime:'10:00',durationMinutes:30},'Africa/Nairobi')
assert.match(await ics.text(),/DTSTART:20300501T070000Z\r\nDTEND:20300501T073000Z/)
console.log('PASS — single and bulk invitations, atomic log, capacity conflict and UTC calendar file')

const updates=[]
let saved=false
globalThis.mockBatch=()=>({
  update:(ref,data)=>updates.push([ref,data]),
  set:(ref,data)=>updates.push([ref,data]),
  commit:async()=>{saved=true}
})
const task={id:'one',completed:false}
const actor={actorUid:'owner',actorName:'Workspace member'}
assert.equal(await api.toggleWorkspaceTask('test',task,[task,{id:'two',completed:false}],actor),50)
assert.ok(saved)
assert.deepEqual(updates.map(([ref,data])=>[ref.path,data.completed??data.readinessPercent]),[['workspaces/test/tasks/one',true],['auditLogs',undefined],['workspaces',50]])
globalThis.mockBatch=()=>({update(){},set(){},commit:async()=>{throw Error('Rejected')}})
await assert.rejects(()=>api.toggleWorkspaceTask('test',task,[task],actor),/Rejected/)
console.log('PASS checklist write and rejection')
