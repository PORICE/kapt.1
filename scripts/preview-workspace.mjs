// Fill only missing fields so a dev server restart preserves local edits.
export async function ensurePreviewWorkspace(db) {
  if (db.projectId !== 'demo-kapt-local' || process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8188') {
    throw new Error('Preview workspace setup requires the local KAPT emulator.')
  }
  const ref = db.doc('workspaces/care-preview-workspace')
  await db.runTransaction(async tx => {
    const snapshot = await tx.get(ref)
    const data = snapshot.data() ?? {}
    const defaults = {
      id: ref.id, ownerUid: 'care-preview-customer', organiserUid: 'care-preview-organiser',
      exhibitionId: 'care-preview-event', exhibitionName: 'KAPT Preview Expo',
      companyName: 'Preview Exhibitor', licenceStatus: 'active', accessSource: 'direct_request',
      standNumber: 'TBD', readinessPercent: 0,
      createdAt: snapshot.createTime ?? new Date(), updatedAt: snapshot.updateTime ?? new Date(),
    }
    const missing = Object.entries(defaults).filter(([key]) => !(key in data))
    if (missing.length) tx.set(ref, Object.fromEntries(missing), {merge: true})
  })
}
