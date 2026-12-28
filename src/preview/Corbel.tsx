"use client";

import DotSpotlightBackground from "@/components/ui/dot-spotlight-background"
import CorbelDashboard, { type CorbelPalette } from "@/components/ui/corbel-sales-dashboard";
import { getTenantProfile } from '../tenant/tenantProfile';

const settings = {
  storeName: "",
  ownerName: "",
  palette: "mono",
};

const PALETTES: CorbelPalette[] = ["mono", "pastel", "ocean", "sage"];

/** Opens light and keeps its own theme: the moon button in its dock switches it with a circular reveal, independent of the site's theme. */
export default function Demo(props: Partial<typeof settings> = {}) {
  const tenant = getTenantProfile();
  const s = { ...settings, storeName: `${tenant.name} Studio`, ownerName: tenant.name, ...props };
  const palette = PALETTES.find((p) => p === s.palette) ?? "mono";
  return (
    <div className="corbel-example min-h-screen w-full">
      <DotSpotlightBackground fixed />
      <CorbelDashboard storeName={s.storeName} ownerName={s.ownerName} palette={palette} />
    </div>
  );
}
