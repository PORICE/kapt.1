export type ArchiveFile = {name: string; content: string}
export const archiveVersion = 'archive-2026-1'

// Deterministic signature over the exported files, independent of order.
// Two seeds give a 64-bit fingerprint for the fresh-version check.
export function archiveSignature(files: readonly ArchiveFile[]): string {
  let a = 0x811c9dc5
  let b = 0x9e3779b9
  const mix = (text: string) => {
    for (let i = 0; i < text.length; i++) {
      const code = text.charCodeAt(i)
      a = Math.imul(a ^ code, 0x01000193) >>> 0
      b = Math.imul(b ^ (code + i), 0x85ebca6b) >>> 0
    }
    a = Math.imul(a ^ 0xff, 0x01000193) >>> 0
    b = Math.imul(b ^ 0x7f, 0x85ebca6b) >>> 0
  }
  for (const file of [...files].sort((x, y) => x.name < y.name ? -1 : x.name > y.name ? 1 : 0)) {
    mix(file.name)
    mix('\0')
    mix(file.content)
    mix('\u0001')
  }
  return a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0')
}

export function archiveFreshness(lastSignature: string | null | undefined, currentSignature: string): 'none' | 'current' | 'stale' {
  if (!lastSignature) return 'none'
  return lastSignature === currentSignature ? 'current' : 'stale'
}

export function buildArchiveManifest(input: {
  signature: string
  company: string
  exhibition: string
  standNumber: string
  exportedAt: string
  recordCounts: Record<string, number>
  files: readonly ArchiveFile[]
  omittedFolders: readonly string[]
}): string {
  return JSON.stringify({
    archive: 'KAPT_Exhibition_Archive',
    version: archiveVersion,
    signature: input.signature,
    exportedAt: input.exportedAt,
    company: input.company,
    exhibition: input.exhibition,
    standNumber: input.standNumber,
    recordCounts: input.recordCounts,
    files: input.files.map(file => ({path: file.name, characters: file.content.length})),
    omittedFolders: [...input.omittedFolders],
  }, null, 2)
}
