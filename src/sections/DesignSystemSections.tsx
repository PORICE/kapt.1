import { getTenantProfile } from '../tenant/tenantProfile';

// Keep the reference isolated from the authenticated shell and its theme.
export default function DesignSystemReference() {
  return <iframe title={`${getTenantProfile().name} design system`} src="/design-system" className="w-full h-[85dvh] border-0 rounded-2xl" />
}
