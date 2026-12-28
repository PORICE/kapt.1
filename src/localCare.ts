// Only explicit localhost preview URLs use the emulator project.
export const localCareEnabled = Boolean(import.meta.env?.DEV && location.hostname === 'localhost')
export const previewRoles = ['customer','agent','manager','admin'] as const
export const localRole = localCareEnabled
  ? ([...previewRoles,'organiser','partner'] as const).find(role => role === new URLSearchParams(location.search).get('careLocal'))
  : undefined
export const previewLink = (role:typeof previewRoles[number]) => '/?careLocal='+role+'#care/overview'

const params = localCareEnabled ? new URLSearchParams(location.search) : null
// Older Connect links omitted the emulator flag for this reserved sample event.
const legacyVisitor = params?.get('exhibition') === 'sales-preview-expo' && params.has('ws') && !params.has('salesLocal') && !localRole
export const salesRole = legacyVisitor ? 'visitor' : localCareEnabled ? (['admin','seller','lead','buyer','visitor'] as const).find(role=>role===new URLSearchParams(location.search).get('salesLocal')) : undefined

// Keep comparison sign-in separate from ordinary emulator and production tabs.
export const comparisonStaff = localCareEnabled && window.self !== window.top && params?.has('compare') &&
  ['admin','seller','lead','agent','manager'].includes(localRole || salesRole || '')
  ? localRole || salesRole : undefined
