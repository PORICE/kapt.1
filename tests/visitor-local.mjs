// Local fixtures only. Never contact the connected project.
process.env.GCLOUD_PROJECT='demo-kapt-local'
process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8188'
const {db}=await import('../care/index.mjs')
const {seedVisitorPreview}=await import('../scripts/visitor-preview.mjs')
await seedVisitorPreview(db)
await db.terminate()
