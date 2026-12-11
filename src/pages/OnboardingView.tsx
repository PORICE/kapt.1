import React, { useEffect, useMemo, useState } from 'react';
import { Building2, Briefcase, Wrench, Compass, ArrowRight, ArrowLeft, Check } from 'lucide-react';
import { useAuth, UserRole } from '../firebase/authContext';
import { completeUserOnboarding } from '../firebase/kaptService';
import { Button, SurfaceCard, Field, fieldControlProps, Drawer } from '../design-system/components/Primitives';
import { useConfirm } from '../design-system/components/Feedback';
import { normaliseUrl } from '../utils/format';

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

const PHONE_PATTERN = /^[+]?[0-9][0-9\s().-]{5,29}$/;

function readDraft(): Partial<OnboardingDraft> | null {
  try {
    const raw = window.localStorage.getItem(ONBOARDING_DRAFT_KEY);
    return raw ? (JSON.parse(raw) as Partial<OnboardingDraft>) : null;
  } catch {
    return null;
  }
}

function writeDraft(draft: OnboardingDraft) {
  try {
    window.localStorage.setItem(ONBOARDING_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    /* storage unavailable */
  }
}

function clearDraft() {
  try {
    window.localStorage.removeItem(ONBOARDING_DRAFT_KEY);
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

  const roles: RoleOption[] = [
    {
      id: 'organiser',
      title: "I'm an exhibition organiser",
      subtitle: 'Manage your exhibitions, invite exhibitors, and track engagement.',
      commercial: 'Free organiser workspace · 20% licence share',
      icon: <Building2 className="w-5 h-5 text-[#111315]" />,
    },
    {
      id: 'exhibitor',
      title: "I'm an exhibitor",
      subtitle: 'Prepare your stand, manage budgets, rentals, leads, and appointments.',
      commercial: '$100 per exhibition workspace',
      icon: <Briefcase className="w-5 h-5 text-[#111315]" />,
    },
    {
      id: 'partner',
      title: "I'm a service provider",
      subtitle: 'Receive and respond to quote requests for exhibition services.',
      commercial: 'Free listing · 10% commission on confirmed stand contracts',
      icon: <Wrench className="w-5 h-5 text-[#111315]" />,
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
    const draft = readDraft();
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
    writeDraft(currentDraft);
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
    if (Object.keys(errors).length === 0) setStep('review');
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
      });
      await refreshProfile();
      clearDraft();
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
  const selectedRoleTitle = roles.find((r) => r.id === selectedRole)?.title ?? 'Visitor';

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <p className="text-[13px] font-medium text-[#525866]">Welcome to KAPT · Guided Role Onboarding</p>
        <h1 className="font-display text-[32px] font-semibold tracking-[-0.025em] text-[#111315] mt-1">
          {step === 'role'
            ? 'How are you participating?'
            : step === 'details'
            ? `Complete your ${selectedRole} details`
            : 'Review your details'}
        </h1>
        <p className="text-[15px] text-[#525866] mt-2">
          Select your primary role to configure your multi-tenant workspace. Visitors can browse without an account.
        </p>
      </div>

      {/* Progress */}
      <ol aria-label="Onboarding progress" className="flex items-center gap-3 text-[12px]">
        {[
          { n: 1, label: 'Role', id: 'role' },
          { n: 2, label: 'Organisation', id: 'details' },
          { n: 3, label: 'Review', id: 'review' },
        ].map((s, index) => {
          const active = s.n === stepNumber;
          const complete = s.n < stepNumber;
          return (
            <React.Fragment key={s.id}>
              {index > 0 && <span aria-hidden="true" className="h-px w-6 bg-[#E5E7EB]" />}
              <li className={`flex items-center gap-2 ${active ? 'text-[#111315]' : 'text-[#525866]'}`}>
                <span
                  aria-current={active ? 'step' : undefined}
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-full border text-[11px] font-semibold ${
                    active
                      ? 'border-[#111315] bg-[#111315] text-white'
                      : complete
                      ? 'border-[#111315] text-[#111315]'
                      : 'border-[#E5E7EB]'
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
            {roles.map((r) => {
              const active = selectedRole === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedRole(r.id)}
                  className={`text-left p-6 rounded-[20px] border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315] ${
                    active
                      ? 'bg-white border-[#111315] shadow-[0_4px_16px_rgba(17,19,21,0.06)]'
                      : 'bg-white border-[#E5E7EB]/85 hover:border-[#111315]/30'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="p-2.5 rounded-[10px] bg-[#F6F7F9] border border-[#E5E7EB]/70">{r.icon}</span>
                    <span className="text-[12px] text-[#525866]">{r.commercial}</span>
                  </div>
                  <div className="font-display text-[17px] font-semibold text-[#111315]">{r.title}</div>
                  <p className="text-[13px] text-[#525866] mt-1.5 leading-relaxed">{r.subtitle}</p>
                </button>
              );
            })}

            {/* Visitor path is deliberately distinct from a selectable role. */}
            <div className="md:col-span-2 rounded-[20px] border border-dashed border-[#E5E7EB] bg-[#F9FAFB] p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5 mb-1">
                  <span className="p-2 rounded-[10px] bg-white border border-[#E5E7EB]/70">
                    <Compass className="w-5 h-5 text-[#111315]" aria-hidden="true" />
                  </span>
                  <div className="font-display text-[16px] font-semibold text-[#111315]">
                    Just looking? Continue as visitor
                  </div>
                </div>
                <p className="text-[13px] text-[#525866] leading-relaxed">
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
          <form onSubmit={goToReview} className="space-y-5" noValidate>
            <p className="text-[13px] text-[#525866]">
              Contact details are stored in a private, owner-only subcollection.
            </p>

            {errorMsg && (
              <div role="alert" className="p-3 rounded-[10px] bg-[#FEF2F2] border border-[#FECACA] text-[13px] text-[#DC2626]">
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field id="onb-name" label="Contact person" required error={fieldErrors.displayName}>
                <input
                  id="onb-name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315] aria-[invalid=true]:border-[#DC2626]"
                  {...fieldControlProps('onb-name', { error: fieldErrors.displayName })}
                />
              </Field>

              <Field id="onb-org" label="Organisation / company name" required error={fieldErrors.organisationName}>
                <input
                  id="onb-org"
                  value={organisationName}
                  onChange={(e) => setOrganisationName(e.target.value)}
                  placeholder="e.g. Acme Manufacturing Ltd"
                  className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                  {...fieldControlProps('onb-org', { error: fieldErrors.organisationName })}
                />
              </Field>

              <Field id="onb-country" label="Country" required error={fieldErrors.country}>
                <select
                  id="onb-country"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full h-10 px-3 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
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

              <Field id="onb-phone" label="Telephone number (optional)" error={fieldErrors.phone}>
                <input
                  id="onb-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+254 700 000 000"
                  className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                  {...fieldControlProps('onb-phone', { error: fieldErrors.phone })}
                />
              </Field>

              <div className={selectedRole === 'partner' ? '' : 'sm:col-span-2'}>
                <Field id="onb-web" label="Official website (optional)" error={fieldErrors.website}>
                  <input
                    id="onb-web"
                    type="url"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://company.com"
                    className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                    {...fieldControlProps('onb-web', { error: fieldErrors.website })}
                  />
                </Field>
              </div>

              {selectedRole === 'partner' && (
                <Field id="onb-loc" label="Service locations (optional)">
                  <input
                    id="onb-loc"
                    value={serviceLocations}
                    onChange={(e) => setServiceLocations(e.target.value)}
                    placeholder="Nairobi, Dubai, Johannesburg"
                    className="w-full h-10 px-3.5 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                  />
                </Field>
              )}
            </div>

            <div className="pt-1">
              <div className="flex items-start gap-2.5 text-[13px] text-[#525866]">
                <input
                  id="onb-consent"
                  type="checkbox"
                  checked={consentAccepted}
                  onChange={(e) => setConsentAccepted(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-[#E5E7EB]"
                />
                <span>
                  <label htmlFor="onb-consent" className="cursor-pointer">
                    I agree to the
                  </label>{' '}
                  <button
                    type="button"
                    onClick={() => setLegalView('terms')}
                    className="font-medium text-[#111315] underline underline-offset-2 cursor-pointer"
                  >
                    Terms of Service
                  </button>{' '}
                  and{' '}
                  <button
                    type="button"
                    onClick={() => setLegalView('privacy')}
                    className="font-medium text-[#111315] underline underline-offset-2 cursor-pointer"
                  >
                    Privacy Policy
                  </button>
                  , and consent to KAPT storing my contact and organisation details.
                </span>
              </div>
              {fieldErrors.consent && (
                <p role="alert" className="mt-1.5 text-[12px] font-medium text-[#DC2626]">
                  {fieldErrors.consent}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between pt-2">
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
          <form onSubmit={handleSubmit} className="space-y-5">
            <h2 className="font-display text-[18px] font-semibold text-[#111315]">Review your details</h2>
            {errorMsg && (
              <div role="alert" className="p-3 rounded-[10px] bg-[#FEF2F2] border border-[#FECACA] text-[13px] text-[#DC2626]">
                {errorMsg}
              </div>
            )}

            <dl className="divide-y divide-[#F2F4F7] rounded-[12px] border border-[#E5E7EB]">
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
              ].map((row) => (
                <div key={row.label} className="flex items-start justify-between gap-4 px-4 py-3 text-[13px]">
                  <dt className="text-[#525866]">{row.label}</dt>
                  <dd className="max-w-[60%] break-words text-right font-medium text-[#111315]">{row.value}</dd>
                </div>
              ))}
            </dl>

            <p className="text-[12px] text-[#525866]">
              What happens next: KAPT provisions your {selectedRole} workspace. Organisers and service providers are
              submitted for verification; exhibitors are ready to activate per exhibition. You&rsquo;ll receive a
              confirmation email to {user?.email || 'your account'}.
            </p>

            <div className="flex items-center justify-between pt-2">
              <Button type="button" variant="secondary" onClick={() => setStep('details')}>
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                Back
              </Button>
              <Button type="submit" variant="primary" disabled={saving}>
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
        title={legalView === 'terms' ? 'Terms of Service' : 'Privacy Policy'}
      >
        <div className="h-full overflow-y-auto p-6 text-[13px] leading-relaxed text-[#525866]">
          <p
            role="note"
            className="mb-4 rounded-[10px] border border-[#FDE68A] bg-[#FFFBEB] p-3 text-[12px] text-[#B45309]"
          >
            Draft scaffold pending legal review. This summary is not a substitute for counsel; final legal copy must be
            supplied before production launch.
          </p>
          {legalView === 'terms' ? (
            <section className="space-y-3">
              <h3 className="font-display text-[15px] font-semibold text-[#111315]">Terms of Service</h3>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>KAPT provides exhibition discovery, workspace management, commercial services, and verification tools.</li>
                <li>You must provide accurate organisation details and ensure only authorised people can access your workspace.</li>
                <li>Role-specific commercial terms apply, such as exhibitor fees, organiser licence share, partner commission, or exclusives rental terms, shown before you commit.</li>
                <li>Invoices, rental terms, cancellation terms, and refunds are shown on the relevant order screens and confirmed before payment.</li>
                <li>You must not submit unlawful, fraudulent, infringing, misleading, or harmful content.</li>
                <li>KAPT may verify organisations, reject misleading listings, suspend misuse, or restrict commercial services.</li>
                <li>Paid or verification-gated actions require any checks KAPT says are required.</li>
              </ul>
            </section>
          ) : (
            <section className="space-y-3">
              <h3 className="font-display text-[15px] font-semibold text-[#111315]">Privacy Policy</h3>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>We collect contact, organisation, account, exhibition, appointment, order, verification, support, and audit data you choose to provide.</li>
                <li>We use it to run your workspace, publish permitted exhibition information, manage bookings and orders, provide support, verify accounts, secure the platform, and meet legal obligations.</li>
                <li>Contact details are stored in a private, owner-only subcollection; exhibitor appointment and QR details are shared with the exhibitor stand you choose to share them with.</li>
                <li>We retain records while your account is active and as needed for audit, dispute, legal, or financial requirements.</li>
                <li>You can request correction or deletion of eligible personal data, subject to legal retention duties.</li>
                <li>We aim to protect data but no transmission or storage method is completely secure.</li>
              </ul>
            </section>
          )}
        </div>
      </Drawer>
    </div>
  );
}
