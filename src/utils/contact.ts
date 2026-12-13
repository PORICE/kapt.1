export const cleanName = (value: string) => value.trim().replace(/\s+/g, ' ')
export const cleanEmail = (value: string) => value.trim().replace(/@(.+)$/, domain => domain.toLowerCase())
export function cleanPhone(value: string) {
  const input = value.trim()
  // Preserve local prefixes and free-form extensions without guessing a country.
  if (!/^\+?[\d\s().-]+$/.test(input)) return input
  return input.replace(/[\s().-]/g, '').replace(/^00(?=\d)/, '+')
}
