/**
 * Ordering helpers for drag-and-drop lists.
 *
 * The stored value is a presentation preference only: the underlying records
 * are never rewritten. Unknown or deleted ids are ignored and new records are
 * appended, so the list stays correct when data changes elsewhere.
 */

export function mergeOrder<T extends { id: string }>(
  items: readonly T[],
  order: readonly string[]
): T[] {
  const byId = new Map(items.map(item => [item.id, item]))
  const seen = new Set<string>()
  const merged: T[] = []
  for (const id of order) {
    const item = byId.get(id)
    if (!item || seen.has(id)) continue
    seen.add(id)
    merged.push(item)
  }
  for (const item of items) {
    if (!seen.has(item.id)) merged.push(item)
  }
  return merged
}

export function moveId(ids: readonly string[], id: string, to: number): string[] {
  const from = ids.indexOf(id)
  if (from < 0) return [...ids]
  const target = Math.max(0, Math.min(ids.length - 1, to))
  if (target === from) return [...ids]
  const next = [...ids]
  next.splice(from, 1)
  next.splice(target, 0, id)
  return next
}

const PREFIX = 'kapt.task-order.'

export function taskOrderKey(workspaceId: string): string {
  return PREFIX + workspaceId
}

export function readOrder(key: string): string[] {
  if (typeof window === 'undefined') return []
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(key) || '[]')
    return Array.isArray(parsed)
      ? parsed.filter((value): value is string => typeof value === 'string')
      : []
  } catch {
    return []
  }
}

export function writeOrder(key: string, ids: readonly string[]): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(key, JSON.stringify(ids))
  } catch {
    // Storage can be unavailable (private mode, quota). Ordering stays in memory.
  }
}
