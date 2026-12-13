export interface Capacity {
  id: string; organiserUid: string; exhibitionId: string; paymentStatus: string
  assignedCount: number; licenceQuantity: number
}
export function allocate(batches: Capacity[], owner: string, exhibition: string, requested: number) {
  const allocations = new Map<string, number>()
  for (const batch of batches) {
    if (!requested) break
    if (batch.exhibitionId !== exhibition || batch.organiserUid !== owner ||
        batch.paymentStatus === 'Cancelled' || allocations.has(batch.id)) continue
    const count = Math.min(requested, batch.licenceQuantity - batch.assignedCount)
    if (Number.isSafeInteger(count) && count > 0) {
      allocations.set(batch.id, count)
      requested -= count
    }
  }
  return allocations
}

export function asDate(value: unknown): Date | undefined {
  const raw = value as {toDate?: () => Date; seconds?:number}
  const date = value instanceof Date ? value : raw?.toDate?.() ??
    (typeof raw?.seconds === 'number' ? new Date(raw.seconds * 1000)
      : typeof value === 'string' || typeof value === 'number' ? new Date(value) : undefined)
  return date && Number.isFinite(date.getTime()) ? date : undefined
}

export function monthly(records: {createdAt?:unknown; amount:number}[], months: number, now = new Date()) {
  const points = Array.from({length:months}, (_,i) => {
    const start = new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()+i-months+1,1))
    return {label:start.toLocaleString('en-GB',{month:'short',year:'2-digit',timeZone:'UTC'}),value:0}
  })
  for (const record of records) {
    const date = asDate(record.createdAt)
    if (!date || date > now) continue
    const offset = (now.getUTCFullYear()-date.getUTCFullYear())*12+now.getUTCMonth()-date.getUTCMonth()
    if (points[months-1-offset]) points[months-1-offset].value += record.amount
  }
  return points
}

export function readinessLabel(total:number, done:number) {
  if (!total || !done) return 'Not started'
  if (done === total) return 'Checklist complete'
  const percent = done / total * 100
  return percent < 40 ? 'Preparation started' : percent < 70 ? 'In progress' : percent < 90 ? 'Nearly ready' : 'Final checks'
}
