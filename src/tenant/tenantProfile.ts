// Runtime white-label tenant profile. Every field has a safe KAPT default.
export type SenderLocal = 'hello' | 'organisers' | 'exhibitors' | 'partners' | 'billing' | 'exclusives' | 'notifications';

export interface TenantProfile {
  id: string;
  name: string;
  wordmark: string;
  tagline: string;
  description: string;
  logoUrl: string;
  markUrl: string;
  faviconUrl: string;
  supportEmail: string;
  emailDomain: string;
  colors: { primary: string; accent: string };
}

export const DEFAULT_TENANT: TenantProfile = {
  id: 'default',
  name: 'KAPT',
  wordmark: 'kapt.',
  tagline: 'Everything exhibition. One place.',
  description: 'KAPT is the global exhibition management and commercial services platform: exhibition discovery, role dashboards for organisers, exhibitors, partners and admins, and zero-account visitor booking.',
  logoUrl: '',
  markUrl: '',
  faviconUrl: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20'%3E%3Crect width='20' height='20' rx='4' fill='%23065ECB'/%3E%3Cpath d='M4.5 4.5V15.5M4.5 10L11.5 4.5M7.5 8.5L14.5 15.5' stroke='%23FFFFFF' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E",
  supportEmail: 'support@kapt.com',
  emailDomain: 'kapt.com',
  colors: { primary: '#121212', accent: '#2455EE' },
};

let current: TenantProfile = DEFAULT_TENANT;

const text = (value: unknown, max: number) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const hex = (value: unknown, fallback: string) => typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value.trim()) ? value.trim() : fallback;
const safeUrl = (value: unknown) => {
  const url = text(value, 600);
  if (!url) return '';
  return /^https:\/\//i.test(url) || url.startsWith('/') || /^data:image\/(png|jpeg|webp|svg\+xml);base64,/i.test(url) ? url : '';
};
const domain = (value: unknown) => {
  const valueText = text(value, 180).toLowerCase();
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(valueText) ? valueText : '';
};
const email = (value: unknown, fallback: string) => {
  const valueText = text(value, 180).toLowerCase();
  return /^[^@\s/]+@[^@\s/]+\.[^@\s/]+$/.test(valueText) ? valueText : fallback;
};

export function normalizeTenant(id: string, data?: Record<string, unknown> | null): TenantProfile {
  const source = data ?? {};
  const name = text(source.name, 60) || DEFAULT_TENANT.name;
  const emailDomain = domain(source.emailDomain) || DEFAULT_TENANT.emailDomain;
  const colors = (source.colors && typeof source.colors === 'object' ? source.colors : {}) as Record<string, unknown>;
  return {
    id,
    name,
    wordmark: text(source.wordmark, 40) || (name === DEFAULT_TENANT.name ? DEFAULT_TENANT.wordmark : name),
    tagline: text(source.tagline, 120) || DEFAULT_TENANT.tagline,
    description: text(source.description, 300) || DEFAULT_TENANT.description,
    logoUrl: safeUrl(source.logoUrl),
    markUrl: safeUrl(source.markUrl),
    faviconUrl: safeUrl(source.faviconUrl) || DEFAULT_TENANT.faviconUrl,
    supportEmail: email(source.supportEmail, 'support@' + emailDomain),
    emailDomain,
    colors: {
      primary: hex(colors.primary ?? source.primaryColor, DEFAULT_TENANT.colors.primary),
      accent: hex(colors.accent ?? source.accentColor, DEFAULT_TENANT.colors.accent),
    },
  };
}

export function getTenantProfile(): TenantProfile {
  return current;
}

export function setTenantProfile(profile: TenantProfile) {
  current = profile;
}

export function senderEmail(localPart: SenderLocal): `${SenderLocal}@${string}` {
  return `${localPart}@${getTenantProfile().emailDomain}`;
}

function rgb(hexColor: string): [number, number, number] {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hexColor);
  return match ? [parseInt(match[1], 16), parseInt(match[2], 16), parseInt(match[3], 16)] : [18, 18, 18];
}

export function readableOn(hexColor: string): string {
  const [r, g, b] = rgb(hexColor).map(value => {
    const channel = value / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.55 ? '#121212' : '#FFFFFF';
}

export function tenantSlug(): string {
  return (getTenantProfile().wordmark || getTenantProfile().name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'tenant';
}

export function applyTenantTheme(profile = current) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.style.setProperty('--ds-primary', profile.colors.primary);
  root.style.setProperty('--primary', profile.colors.primary);
  root.style.setProperty('--primary-foreground', readableOn(profile.colors.primary));
  root.style.setProperty('--ds-accent', profile.colors.accent);
  root.style.setProperty('--ds-fill', profile.colors.accent);
  root.style.setProperty('--ds-link', profile.colors.accent);
  root.dataset.tenant = profile.id;
}

export function applyTenantDocument(profile = current) {
  if (typeof document === 'undefined') return;
  const title = profile.name + ' — ' + profile.tagline;
  document.title = title;
  const meta = (selector: string, value: string) => {
    const element = document.querySelector<HTMLMetaElement>(selector);
    if (element) element.content = value;
  };
  meta('meta[name="description"]', profile.description);
  meta('meta[property="og:title"]', title);
  meta('meta[property="og:description"]', profile.description);
  const launch = document.getElementById('launch');
  if (launch) launch.setAttribute('aria-label', 'Open ' + profile.name);
  const favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (favicon) favicon.href = profile.faviconUrl;
  const mark = document.getElementById('launch-mark');
  if (mark) {
    mark.style.color = profile.colors.accent;
    if (profile.logoUrl) {
      const image = document.createElement('img');
      image.src = profile.logoUrl;
      image.alt = profile.name;
      image.style.height = '28px';
      image.style.width = 'auto';
      mark.replaceChildren(image);
    } else {
      mark.textContent = profile.wordmark;
    }
  }
}

