import assert from 'node:assert/strict'
import {archiveFreshness, archiveSignature, archiveVersion, buildArchiveManifest} from '../src/platform/archive.ts'

const files=[{name:'KAPT_Exhibition_Archive/01_Leads/leads.csv',content:'a,b\n1,2'},
  {name:'KAPT_Exhibition_Archive/manifest.json',content:'{}'}]
const signature=archiveSignature(files)
assert.match(signature,/^[0-9a-f]{16}$/)
// Signature ignores order and changes with any path or content.
assert.equal(archiveSignature([...files].reverse()),signature)
assert.notEqual(archiveSignature([{...files[0],content:'a,b\n1,3'},files[1]]),signature)
assert.notEqual(archiveSignature([{name:files[0].name+'x',content:files[0].content},files[1]]),signature)
assert.notEqual(archiveSignature(files.slice(0,1)),signature)

// Freshness: no record, matching record and changed record.
assert.equal(archiveFreshness(null,signature),'none')
assert.equal(archiveFreshness(undefined,signature),'none')
assert.equal(archiveFreshness(signature,signature),'current')
assert.equal(archiveFreshness('0000000000000000',signature),'stale')

// Manifest carries the version, signature, counts, files and omitted folders.
const manifest=JSON.parse(buildArchiveManifest({signature,company:'Studio QA',exhibition:'QA Expo',standNumber:'D22',
  exportedAt:'2030-01-01T00:00:00.000Z',recordCounts:{leads:101,appointments:61,expenses:51,documents:0},
  files,omittedFolders:['05_Invoices','06_Contracts']}))
assert.equal(manifest.archive,'KAPT_Exhibition_Archive')
assert.equal(manifest.version,archiveVersion)
assert.equal(manifest.signature,signature)
assert.equal(manifest.company,'Studio QA')
assert.equal(manifest.exhibition,'QA Expo')
assert.equal(manifest.standNumber,'D22')
assert.equal(manifest.exportedAt,'2030-01-01T00:00:00.000Z')
assert.deepEqual(manifest.recordCounts,{leads:101,appointments:61,expenses:51,documents:0})
assert.deepEqual(manifest.files.map(f=>f.path),files.map(f=>f.name))
assert.deepEqual(manifest.omittedFolders,['05_Invoices','06_Contracts'])
console.log('PASS 33.02 archive signature, manifest version and file list; 33.03 fresh-version detection')
