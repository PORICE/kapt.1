const fallback = {
  name: 'KAPT',
  wordmark: 'kapt.',
  tagline: 'Everything exhibition. One place.',
  emailDomain: 'kapt.com',
}

const text = (value, max, fallbackValue) => {
  if (typeof value !== 'string') return fallbackValue
  const cleaned = value.trim().slice(0, max)
  return cleaned || fallbackValue
}

export const tenantPrefix = (tenant) => tenant.wordmark.replace(/[^a-z0-9]+/gi, '').toUpperCase() || 'KAPT'

export const tenantId = () => {
  const requested = process.env.TENANT_ID || process.env.KAPT_TENANT_ID || 'default'
  return /^[a-zA-Z0-9_-]{1,60}$/.test(requested) ? requested : 'default'
}

export function normalizeTenant(data) {
  const source = data && typeof data === 'object' ? data : {}
  const requestedDomain = text(source.emailDomain, 120, fallback.emailDomain).toLowerCase()
  const emailDomain = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(requestedDomain) ? requestedDomain : fallback.emailDomain
  const email = text(source.supportEmail, 160, '').toLowerCase()
  const name = text(source.name, 80, fallback.name)
  return {
    name,
    wordmark: text(source.wordmark, 60, name === fallback.name ? fallback.wordmark : name),
    tagline: text(source.tagline, 160, fallback.tagline),
    supportEmail: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? email : `support@${emailDomain}`,
    emailDomain,
  }
}

export async function readTenant(db) {
  try {
    const snapshot = await db.doc(`tenants/${tenantId()}`).get()
    return normalizeTenant(snapshot.data())
  } catch {
    return normalizeTenant(null)
  }
}
