// Only explicit localhost preview URLs use the emulator project.
export const localCareEnabled = Boolean(import.meta.env?.DEV && location.hostname === 'localhost')
export const previewRoles = ['customer','agent','manager','admin'] as const
export const localRole = localCareEnabled
  ? previewRoles.find(role => role === new URLSearchParams(location.search).get('careLocal'))
  : undefined
export const previewLink = (role:typeof previewRoles[number]) => '/?careLocal='+role+'#care/overview'

export const salesRole = localCareEnabled ? (['admin','seller','lead','buyer','visitor'] as const).find(role=>role===new URLSearchParams(location.search).get('salesLocal')) : undefined
