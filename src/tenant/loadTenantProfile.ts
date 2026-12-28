import {
  applyTenantDocument,
  applyTenantTheme,
  normalizeTenant,
  setTenantProfile,
} from './tenantProfile';

function tenantIdFromRuntime(): string {
  const fromQuery = import.meta.env.DEV ? new URLSearchParams(location.search).get('tenant') : null;
  const requested = (fromQuery || import.meta.env.VITE_TENANT_ID || 'default').trim();
  return /^[a-zA-Z0-9_-]{1,64}$/.test(requested) ? requested : 'default';
}

// Loads tenants/{id} from Firestore. Missing document, offline state or invalid
// data keeps the KAPT default so the app always starts.
export async function loadTenantProfile(): Promise<void> {
  const id = tenantIdFromRuntime();
  try {
    const { db } = await import('../firebase/config');
    const { doc, getDoc } = await import('firebase/firestore');
    const snapshot = await Promise.race([
      getDoc(doc(db, 'tenants', id)),
      new Promise<null>(resolve => setTimeout(() => resolve(null), 2500)),
    ]);
    setTenantProfile(snapshot?.exists() ? normalizeTenant(id, snapshot.data() as Record<string, unknown>) : normalizeTenant(id, null));
  } catch {
    setTenantProfile(normalizeTenant(id, null));
  }
  applyTenantTheme();
  applyTenantDocument();
}
