import { useSlide } from '@/components/motion/useSlide'
import { Button as UiButton } from '@/components/ui/button'
import { RadioGroup } from '@/components/ui/radio-group'
import { RadioGroup as Radio } from 'radix-ui'
import { Input } from '@/components/ui/input';
import React, { useEffect, useMemo, useState } from 'react';
import { Building2, Briefcase, Wrench, Compass, ArrowRight, ArrowLeft, Check } from 'lucide-react';
import { useAuth, UserRole } from '../firebase/authContext';
import { completeUserOnboarding } from '../firebase/kaptService';
import { Button, SurfaceCard, Field, fieldControlProps, Drawer } from '../design-system/components/Primitives';
import { useConfirm } from '../design-system/components/Feedback';
import { formatDate, normaliseUrl } from '../utils/format';
import { LegalDocumentView } from '../components/LegalDocumentView';
import { LEGAL_DOCUMENTS, LegalDocument } from '../content/legalDocuments';
import { getLegalDocumentForDisplay } from '../firebase/legalService';

type SelectableRole = Exclude<UserRole, 'super_admin'>;
type OnboardingStep = 'role' | 'details' | 'review';

function readInitialOnboardingStep(): OnboardingStep {
  if (typeof window === 'undefined') return 'role';
  const saved = new URLSearchParams(window.location.search).get('step');
  return saved === 'details' || saved === 'review' ? saved : 'role';
}

const ONBOARDING_DRAFT_KEY = 'kapt.onboardingDraft';

const COUNTRIES = [
  'Kenya', 'Nigeria', 'South Africa', 'Uganda', 'Tanzania', 'Rwanda', 'Ghana', 'Egypt', 'Morocco',
  'UAE', 'Saudi Arabia', 'Qatar', 'Jordan', 'Turkey', 'Israel', 'France', 'Germany', 'United Kingdom',
  'Ireland', 'Spain', 'Portugal', 'Italy', 'Netherlands', 'Belgium', 'Sweden', 'Norway', 'Denmark',
  'Finland', 'Switzerland', 'Austria', 'Poland', 'Czechia', 'USA', 'Canada', 'Mexico', 'Brazil',
  'Argentina', 'Chile', 'India', 'China', 'Japan', 'South Korea', 'Singapore', 'Malaysia', 'Thailand',
  'Vietnam', 'Indonesia', 'Philippines', 'Australia', 'New Zealand', 'Other',
];

interface RoleOption {
  id: SelectableRole;
  title: string;
  subtitle: string;
  commercial: string;
  icon: React.ReactNode;
}

const detailsFields = [
  { key: 'displayName', id: 'onb-name', label: 'Contact person' },
  { key: 'organisationName', id: 'onb-org', label: 'Organisation' },
  { key: 'country', id: 'onb-country', label: 'Country' },
  { key: 'phone', id: 'onb-phone', label: 'Telephone' },
  { key: 'website', id: 'onb-web', label: 'Website' },
  { key: 'consent', id: 'onb-consent', label: 'Legal acceptance' },
];

const phoneHint = 'Include your country code, for example +254 700 000 000.';
const websiteHint = 'Enter the public address of your website, for example https://company.com.';
const organisationHint = 'Enter the name exhibitors and organisers should see.';

const PHONE_PATTERN = /^[+]?[0-9][0-9\s().-]{5,29}$/;

function readDraft(uid:string): Partial<OnboardingDraft> | null {
  try {
    const raw = window.localStorage.getItem(ONBOARDING_DRAFT_KEY+'.'+uid);
    return raw ? (JSON.parse(raw) as Partial<OnboardingDraft>) : null;
  } catch {
    return null;
  }
}

function writeDraft(uid:string,draft: OnboardingDraft) {
  try {
    window.localStorage.setItem(ONBOARDING_DRAFT_KEY+'.'+uid, JSON.stringify(draft));
  } catch {
    /* storage unavailable */
  }
}

function clearDraft(uid:string) {
  try {
    window.localStorage.removeItem(ONBOARDING_DRAFT_KEY+'.'+uid);
  } catch {
    /* storage unavailable */
  }
}

interface OnboardingDraft {
  selectedRole: SelectableRole | null;
  displayName: string;
  organisationName: string;
  country: string;
  phone: string;
  website: string;
  serviceLocations: string;
  consentAccepted: boolean;
}

export function OnboardingView({
  onComplete,
  onBrowseVisitor,
}: {
  onComplete: () => void;
  onBrowseVisitor: () => void;
}) {
  const { user, refreshProfile } = useAuth();
  const confirm = useConfirm();
  const [step, setStep] = useState<OnboardingStep>(readInitialOnboardingStep);
  const [selectedRole, setSelectedRole] = useState<SelectableRole | null>(null);
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [organisationName, setOrganisationName] = useState('');
  const [country, setCountry] = useState('Kenya');
  const [phone, setPhone] = useState('');
  const [website, setWebsite] = useState('');
  const [serviceLocations, setServiceLocations] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [legalView, setLegalView] = useState<'terms' | 'privacy' | null>(null);
  const [legalDocs, setLegalDocs] = useState<{ terms: LegalDocument; privacy: LegalDocument }>({
    terms: LEGAL_DOCUMENTS.terms,
    privacy: LEGAL_DOCUMENTS.privacy,
  });

  // Load the published legal copy so the user reads, and accepts, exactly the
  // version that is currently in force. The bundled copy is the fallback.
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const [terms, privacy] = await Promise.all([
        getLegalDocumentForDisplay('terms'),
        getLegalDocumentForDisplay('privacy'),
      ]);
      if (!cancelled) setLegalDocs({ terms, privacy });
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const roles: RoleOption[] = [
    {
      id: 'organiser',
      title: "I'm an exhibition organiser",
      subtitle: 'Manage your exhibitions, invite exhibitors, and track engagement.',
      commercial: 'Free organiser workspace · 20% licence share',
      icon: <Building2 className="w-5 h-5 text-foreground" />,
    },
    {
      id: 'exhibitor',
      title: "I'm an exhibitor",
      subtitle: 'Prepare your stand, manage budgets, rentals, leads, and appointments.',
      commercial: '$100 per exhibition workspace',
      icon: <Briefcase className="w-5 h-5 text-foreground" />,
    },
    {
      id: 'partner',
      title: "I'm a service provider",
      subtitle: 'Receive and respond to quote requests for exhibition services.',
      commercial: 'Free listing · 10% commission on confirmed stand contracts',
      icon: <Wrench className="w-5 h-5 text-foreground" />,
    },
  ];

  const currentDraft = useMemo<OnboardingDraft>(
    () => ({
      selectedRole,
      displayName,
      organisationName,
      country,
      phone,
      website,
      serviceLocations,
      consentAccepted,
    }),
    [selectedRole, displayName, organisationName, country, phone, website, serviceLocations, consentAccepted]
  );

  const dirty =
    selectedRole !== null ||
    displayName !== (user?.displayName || '') ||
    organisationName.trim() !== '' ||
    phone.trim() !== '' ||
    website.trim() !== '' ||
    serviceLocations.trim() !== '' ||
    consentAccepted;

  // Keep `?step=` in the URL so onboarding progress can be restored,
  // shared, and navigated with browser back/forward.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (step === 'role') url.searchParams.delete('step');
    else url.searchParams.set('step', step);
    window.history.replaceState(null, '', url.toString());
  }, [step]);

  useEffect(() => {
    const onPopState = () => {
      const saved = new URLSearchParams(window.location.search).get('step');
      setStep(saved === 'details' || saved === 'review' ? saved : 'role');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Restore a saved draft on mount.
  useEffect(() => {
    if(!user) return
    const draft = readDraft(user.uid);
    if (!draft) return;
    if (draft.selectedRole) setSelectedRole(draft.selectedRole);
    if (draft.displayName) setDisplayName(draft.displayName);
    if (draft.organisationName) setOrganisationName(draft.organisationName);
    if (draft.country) setCountry(draft.country);
    if (draft.phone) setPhone(draft.phone);
    if (draft.website) setWebsite(draft.website);
    if (draft.serviceLocations) setServiceLocations(draft.serviceLocations);
    if (draft.consentAccepted) setConsentAccepted(true);
  }, []);

  // Keep a local draft so a reload or accidental navigation doesn't lose work.
  useEffect(() => {
    if (!dirty) return;
    if(user) writeDraft(user.uid,currentDraft);
  }, [currentDraft, dirty]);

  const validateDetails = (): Record<string, string> => {
    const errors: Record<string, string> = {};
    if (displayName.trim().length < 2) errors.displayName = 'Enter your name.';
    if (organisationName.trim().length < 2) errors.organisationName = 'Enter your organisation name.';
    if (!country.trim()) errors.country = 'Select your country.';
    if (phone.trim() && !PHONE_PATTERN.test(phone.trim())) {
      errors.phone = 'Enter a valid phone number, e.g. +254 700 000 000.';
    }
    if (website.trim() && !normaliseUrl(website)) {
      errors.website = 'Enter a valid website URL, e.g. https://company.com';
    }
    if (!consentAccepted) errors.consent = 'Please agree to the Terms and Privacy Policy to continue.';
    return errors;
  };

  const goToDetails = () => {
    if (!selectedRole) return;
    setFieldErrors({});
    setStep('details');
  };

  const goToReview = (e?: React.FormEvent) => {
    e?.preventDefault();
    const errors = validateDetails();
    setFieldErrors(errors);
    const firstInvalid = detailsFields.find(field => errors[field.key]);
    if (firstInvalid) {
      requestAnimationFrame(() => document.getElementById(firstInvalid.id)?.focus());
    } else {
      setStep('review');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedRole) return;
    const errors = validateDetails();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setStep('details');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      await completeUserOnboarding({
        uid: user.uid,
        displayName: displayName.trim() || user.displayName || 'KAPT User',
        email: user.email || '',
        role: selectedRole,
        organisationName: organisationName.trim(),
        country: country.trim(),
        phone: phone.trim(),
        website: website.trim() ? normaliseUrl(website) || website.trim() : '',
        serviceLocations: serviceLocations.trim(),
        termsVersion: legalDocs.terms.version,
        privacyVersion: legalDocs.privacy.version,
      });
      await refreshProfile();
      clearDraft(user.uid);
      onComplete();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not complete onboarding.');
    } finally {
      setSaving(false);
    }
  };

  const handleBrowseVisitor = async () => {
    if (dirty) {
      const result = await confirm({
        title: 'Leave onboarding?',
        description:
          'Your progress has been saved as a draft on this device. You can return and pick up where you left off.',
        confirmLabel: 'Continue as visitor',
      });
      if (!result.confirmed) return;
    }
    onBrowseVisitor();
  };

  const stepNumber = step === 'role' ? 1 : step === 'details' ? 2 : 3;
  const slide = useSlide<HTMLDivElement>(stepNumber)
  const selectedRoleTitle = roles.find((r) => r.id === selectedRole)?.title ?? 'Visitor';

  return (
    <div ref={slide} className="max-w-4xl mx-auto space-y-6">
      <div>
        <p className="text-sm font-medium text-brand">Welcome to KAPT · Guided Role Onboarding</p>
        <h1 className="font-display text-4xl font-semibold tracking-[-0.025em] text-foreground mt-1">
          {step === 'role'
            ? 'How are you participating?'
            : step === 'details'
            ? `Complete your ${selectedRole} details`
            : 'Review your details'}
        </h1>
        <p className="text-base text-muted-foreground mt-2">
          {step === 'role'
            ? 'Choose your role. Visitors can browse without an account.'
            : step === 'details'
              ? 'Enter your contact and organisation details.'
              : 'Check your information before you submit.'}
        </p>
      </div>

      {/* Progress */}
      <ol aria-label="Onboarding progress" className="flex items-center gap-2 text-sm">
        {[
          { n: 1, label: 'Role', id: 'role' },
          { n: 2, label: 'Organisation', id: 'details' },
          { n: 3, label: 'Review', id: 'review' },
        ].map((s, index) => {
          const active = s.n === stepNumber;
          const complete = s.n < stepNumber;
          return (
            <React.Fragment key={s.id}>
              {index > 0 && <span aria-hidden="true" className="h-px w-6 bg-border" />}
              <li className={`flex items-center gap-2 ${active ? 'text-foreground' : 'text-muted-foreground'}`}>
                <span
                  aria-current={active ? 'step' : undefined}
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-full border text-xs font-semibold ${
                    active
                      ? 'border-primary bg-primary text-primary-foreground'
                      : complete
                      ? 'border-foreground text-foreground'
                      : 'border-border'
                  }`}
                >
                  {complete ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : s.n}
                </span>
                <span className="font-medium">{s.label}</span>
              </li>
            </React.Fragment>
          );
        })}
      </ol>

      {step === 'role' && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <RadioGroup aria-label="Account role" className="gap-4 md:col-span-2 md:grid-cols-2" value={selectedRole ?? ''} onValueChange={value => setSelectedRole(value as SelectableRole)}>
            {roles.map((r) => {
              const active = selectedRole === r.id;
              return (
                <Radio.Item key={r.id} value={r.id}
                  className={`text-left p-6 rounded-2xl border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    active
                      ? 'bg-warning-soft border-foreground ring-1 ring-ring'
                      : 'bg-card border-border/85 hover:border-foreground/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span className="p-2 rounded-lg bg-background border border-border/70">{r.icon}</span>
                    <span className="text-sm text-muted-foreground">{r.commercial}</span>
                  </div>
                  <div className="font-display text-xl font-medium text-foreground">{r.title}{active && <span className="block mt-2 text-sm font-medium">✓ Selected</span>}</div>
                  <p className="text-base text-muted-foreground mt-2 leading-relaxed">{r.subtitle}</p>
                </Radio.Item>
              );
            })}
            </RadioGroup>
            {/* Visitor path is deliberately distinct from a selectable role. */}
            <div className="md:col-span-2 rounded-2xl border border-dashed border-border bg-secondary p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="p-2 rounded-lg bg-card border border-border/70">
                    <Compass className="w-5 h-5 text-foreground" aria-hidden="true" />
                  </span>
                  <div className="font-display text-base font-semibold text-foreground">
                    Just looking? Continue as visitor
                  </div>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Browse upcoming exhibitions, check organiser verification, and book stand meetings — no registration
                  required.
                </p>
              </div>
              <Button variant="secondary" onClick={() => { void handleBrowseVisitor(); }} className="shrink-0">
                Browse as visitor
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Button>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button type="button" variant="primary" disabled={!selectedRole} onClick={goToDetails}>
              Continue
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Button>
          </div>
        </>
      )}

      {step === 'details' && (
        <SurfaceCard>
          <form onSubmit={goToReview} className="mx-auto max-w-xl space-y-4" noValidate>
            <p className="text-sm text-muted-foreground">
              Contact details are stored in a private, owner-only subcollection.
            </p>

            {errorMsg && (
              <div role="alert" className="p-4 rounded-lg bg-danger-soft border border-danger-soft text-sm text-danger">
                {errorMsg}
              </div>
            )}

            {Object.keys(fieldErrors).length > 0 && (
              <div role="alert" className="space-y-2 rounded-xl bg-danger-soft p-4 text-sm text-foreground">
                <p className="font-semibold">Check the following fields</p>
                <ul>
                  {detailsFields.filter(field => fieldErrors[field.key]).map(field => (
                    <li key={field.id}>
                      <UiButton type="button" variant="plain" size="custom"
                        className="min-h-11 text-left underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
                        onClick={() => document.getElementById(field.id)?.focus()}>
                        {field.label} — {fieldErrors[field.key]}
                      </UiButton>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="space-y-4">
              <Field id="onb-name" label="Contact person" required error={fieldErrors.displayName}>
                <Input
                  id="onb-name"                  required
                  autoComplete="name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full min-h-11 px-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 aria-[invalid=true]:border-danger"
                  {...fieldControlProps('onb-name', { error: fieldErrors.displayName })}
                />
              </Field>

              <Field id="onb-org" label="Organisation / company name" hint={organisationHint} required error={fieldErrors.organisationName}>
                <Input
                  id="onb-org"                  required
                  autoComplete="organization"
                  value={organisationName}
                  onChange={(e) => setOrganisationName(e.target.value)}
                  placeholder="e.g. Acme Manufacturing Ltd"
                  className="w-full min-h-11 px-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
                  {...fieldControlProps('onb-org', { error: fieldErrors.organisationName, hint: fieldErrors.organisationName ? undefined : organisationHint })}
                />
              </Field>

              <Field id="onb-country" label="Country" required error={fieldErrors.country}>
                <select
                  id="onb-country"                  required
                  autoComplete="country-name"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full min-h-11 px-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
                  {...fieldControlProps('onb-country', { error: fieldErrors.country })}
                >
                  {!COUNTRIES.includes(country) && country ? (
                    <option value={country}>{country}</option>
                  ) : null}
                  {COUNTRIES.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </Field>

              <Field id="onb-phone" label="Telephone number (optional)" hint={phoneHint} error={fieldErrors.phone}>
                <Input
                  id="onb-phone"
                  autoComplete="tel"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+254 700 000 000"
                  className="w-full min-h-11 px-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
                  {...fieldControlProps('onb-phone', { error: fieldErrors.phone, hint: fieldErrors.phone ? undefined : phoneHint })}
                />
              </Field>

              <Field id="onb-web" label="Official website (optional)" hint={websiteHint} error={fieldErrors.website}>
                <Input
                  id="onb-web"
                  autoComplete="url"
                  type="url"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://company.com"
                  className="w-full min-h-11 px-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
                  {...fieldControlProps('onb-web', { error: fieldErrors.website, hint: fieldErrors.website ? undefined : websiteHint })}
                />
              </Field>

              {selectedRole === 'partner' && (
                <Field id="onb-loc" label="Service locations (optional)">
                  <Input
                    id="onb-loc"
                    value={serviceLocations}
                    onChange={(e) => setServiceLocations(e.target.value)}
                    placeholder="Nairobi, Dubai, Johannesburg"
                    className="w-full min-h-11 px-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
                  />
                </Field>
              )}
            </div>

            <div className="pt-1">
              <div className="mb-4 divide-y divide-border text-sm">
                {(['terms', 'privacy'] as const).map(id => (
                  <UiButton key={id} variant="plain" size="custom" type="button"
                    onClick={() => setLegalView(id)}
                    className="flex w-full min-h-11 flex-wrap items-center justify-between gap-2 py-2 text-left cursor-pointer">
                    <span className="font-medium underline underline-offset-2">
                      {id === 'terms' ? 'Terms of Service' : 'Privacy Policy'}
                    </span>
                    <span className="text-muted-foreground whitespace-nowrap">Version {legalDocs[id].version}</span>
                  </UiButton>
                ))}
              </div>
              <label className="flex min-h-11 items-start gap-2 rounded-lg p-2 text-sm leading-relaxed cursor-pointer">
                <input
                  id="onb-consent"                  required
                  type="checkbox"
                  checked={consentAccepted}
                  aria-invalid={fieldErrors.consent ? true : undefined}
                  aria-describedby={fieldErrors.consent ? 'onb-consent-error' : undefined}
                  onChange={(e) => setConsentAccepted(e.target.checked)}
                  className="mt-1 h-4 w-4 shrink-0 rounded border-border accent-foreground focus-visible:ring-2 focus-visible:ring-ring"
                />
                <span>
                  I have read and accept the Terms of Service and Privacy Policy above, and consent to KAPT storing my contact and organisation details.
                  <span className="mt-2 block text-muted-foreground">The acceptance is recorded on your account with a server timestamp.</span>
                </span>
              </label>
              {fieldErrors.consent && (
                <p id="onb-consent-error" role="alert" className="mt-2 text-sm font-medium text-danger">
                  {fieldErrors.consent}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setStep('role')}>
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                Back
              </Button>
              <Button type="submit" variant="primary">
                Review
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Button>
            </div>
          </form>
        </SurfaceCard>
      )}

      {step === 'review' && (
        <SurfaceCard>
          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMsg && (
              <div role="alert" className="p-4 rounded-lg bg-danger-soft border border-danger-soft text-sm text-danger">
                {errorMsg}
              </div>
            )}

            <dl className="divide-y divide-secondary rounded-lg border border-border">
              {[
                { label: 'Role', value: selectedRoleTitle.replace("I'm ", '').replace("I'm a", '').trim() || selectedRole },
                { label: 'Contact person', value: displayName.trim() },
                { label: 'Organisation', value: organisationName.trim() },
                { label: 'Country', value: country },
                { label: 'Phone', value: phone.trim() || 'Not provided' },
                { label: 'Website', value: website.trim() ? normaliseUrl(website) || website.trim() : 'Not provided' },
                ...(selectedRole === 'partner'
                  ? [{ label: 'Service locations', value: serviceLocations.trim() || 'Not provided' }]
                  : []),
                {
                  label: 'Legal acceptance',
                  value: `Terms ${legalDocs.terms.version} · Privacy ${legalDocs.privacy.version} (effective ${formatDate(
                    legalDocs.terms.effectiveDate
                  )})`,
                },
              ].map((row) => (
                <div key={row.label} className="flex flex-col sm:flex-row items-start justify-between gap-2 px-4 py-3 text-sm">
                  <dt className="text-muted-foreground">{row.label}</dt>
                  <dd className="min-w-0 max-w-full sm:max-w-[60%] [overflow-wrap:anywhere] sm:text-right font-medium text-foreground">{row.value}</dd>
                </div>
              ))}
            </dl>

            <p className="text-base text-muted-foreground">
              What happens next: KAPT provisions your {selectedRole} workspace. Organisers and service providers are
              submitted for verification; exhibitors are ready to activate per exhibition. You&rsquo;ll receive a
              confirmation email to {user?.email || 'your account'}.
            </p>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setStep('details')}>
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                Back
              </Button>
              <Button type="submit" variant="primary" loading={saving}>
                {saving
                  ? 'Creating account...'
                  : selectedRole === 'exhibitor'
                  ? 'Create exhibitor account'
                  : 'Submit for verification'}
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Button>
            </div>
          </form>
        </SurfaceCard>
      )}

      <Drawer
        open={legalView !== null}
        onClose={() => setLegalView(null)}
        title={legalView === 'terms' ? legalDocs.terms.title : legalDocs.privacy.title}
        ariaLabel={legalView === 'terms' ? legalDocs.terms.title : legalDocs.privacy.title}
        widthClass="w-[min(94vw,620px)]"
      >
        <div className="h-full overflow-y-auto p-6">
          {legalView === 'terms' ? (
            <LegalDocumentView document={legalDocs.terms} />
          ) : (
            <LegalDocumentView document={legalDocs.privacy} />
          )}
          <p className="mt-6 rounded-lg border border-border bg-secondary p-4 text-sm leading-relaxed text-muted-foreground">
            The version shown here is the version currently in force. When you accept, the version and a
            server-generated timestamp are recorded on your account, and we keep the record so the acceptance can
            be shown to you later.
          </p>
        </div>
      </Drawer>
    </div>
  );
}
