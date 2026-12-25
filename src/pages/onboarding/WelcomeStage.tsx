import React, { useMemo, useState } from 'react'
import {
  Building2,
  Briefcase,
  Wrench,
  Compass,
  ArrowRight,
  ArrowLeft,
  Check,
  Sparkles,
  MapPin,
  Target,
  QrCode,
  Users,
  ClipboardCheck,
} from 'lucide-react'
import { RadioGroup } from '@/components/ui/radio-group'
import { RadioGroup as Radio } from 'radix-ui'
import { useAuth } from '../../firebase/authContext'
import { Button, SurfaceCard } from '../../design-system/components/Primitives'

export type WelcomeRole = 'organiser' | 'exhibitor' | 'partner'

export interface WelcomeContext {
  exhibitionName?: string | null;
  organisationName?: string | null;
  standNumber?: string | null;
  invited: boolean;
}

/**
 * The Apple-style welcome: role selection and a personalised invitation card,
 * driven only by information that genuinely exists (an invitation, the
 * account's Google profile). No fabricated personalisation.
 */
export function WelcomeStage({
  ctx,
  selectedRole,
  onSelectRole,
  onContinue,
  onBrowseVisitor,
}: {
  ctx: WelcomeContext;
  selectedRole: WelcomeRole | null;
  onSelectRole: (role: WelcomeRole) => void;
  onContinue: () => void;
  onBrowseVisitor: () => void;
}) {
  const { user } = useAuth();
  const firstName = (user?.displayName || '').split(' ')[0];

  const roles: {
    id: WelcomeRole;
    title: string;
    blurb: string;
    icon: React.ReactNode;
  }[] = useMemo(
    () => [
      {
        id: 'exhibitor',
        title: 'Exhibitor',
        blurb: 'Build connections, collect leads and manage your exhibition experience.',
        icon: <Briefcase className="h-5 w-5" aria-hidden="true" />,
      },
      {
        id: 'organiser',
        title: 'Organiser',
        blurb: 'Create, coordinate and manage exceptional exhibitions.',
        icon: <Building2 className="h-5 w-5" aria-hidden="true" />,
      },
      {
        id: 'partner',
        title: 'Partner',
        blurb: 'Provide exhibition services, connect with exhibitors and manage projects.',
        icon: <Wrench className="h-5 w-5" aria-hidden="true" />,
      },
      {
        id: 'visitor' as const,
        title: 'Visitor',
        blurb: 'Discover exhibitors, arrange meetings and make meaningful connections.',
        icon: <Compass className="h-5 w-5" aria-hidden="true" />,
      },
    ],
    []
  );

  const roleCards = roles.filter((r) => r.id !== 'visitor');

  return (
    <div className="mx-auto w-full max-w-5xl space-y-10">
      {ctx.invited && ctx.exhibitionName ? (
        <>
          <header className="text-center">
            <p className="text-sm font-medium text-brand">Your exhibition workspace is waiting for you</p>
            <h1 className="mt-2 font-display text-4xl font-semibold tracking-[-0.025em] text-foreground sm:text-5xl">
              Welcome to {ctx.exhibitionName}.
            </h1>
          </header>
          <div className="mx-auto max-w-md">
            <SurfaceCard className="relative overflow-hidden">
              <span aria-hidden="true" className="absolute inset-x-0 -top-16 h-32 rounded-full bg-[#3291ff]/10 blur-2xl" />
              <div className="relative flex items-center gap-4">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
                  <Sparkles size={22} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate font-display text-lg font-semibold text-foreground">{ctx.exhibitionName}</p>
                  {ctx.standNumber ? (
                    <p className="text-sm text-muted-foreground">Stand {ctx.standNumber} reserved for you</p>
                  ) : (
                    <p className="text-sm text-muted-foreground">Your exhibitor workspace is ready to set up</p>
                  )}
                </div>
              </div>
            </SurfaceCard>
          </div>
          <div className="flex justify-center">
            <Button variant="primary" size="lg" onClick={onContinue}>
              Set up my workspace
              <ArrowRight size={18} aria-hidden="true" />
            </Button>
          </div>
        </>
      ) : (
        <>
          <header className="text-center">
            <p className="text-sm font-medium text-brand">Your next exhibition experience starts here</p>
            <h1 className="mt-2 font-display text-4xl font-semibold tracking-[-0.025em] text-foreground sm:text-5xl">
              Welcome to KAPT.
            </h1>
            {firstName && (
              <p className="mt-3 text-base text-muted-foreground">Great to see you, {firstName}.</p>
            )}
          </header>

          <div className="text-center">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-foreground">How will you use KAPT?</h2>
            <p className="mt-1 text-base text-muted-foreground">We&rsquo;ll personalize your experience around what you do.</p>
          </div>

          <RadioGroup
            aria-label="How will you use KAPT?"
            value={selectedRole ?? ''}
            onValueChange={(value) => onSelectRole(value as WelcomeRole)}
            className="grid grid-cols-1 gap-4 sm:grid-cols-2"
          >
            {roleCards.map((role) => {
              const active = selectedRole === role.id;
              return (
                <Radio.Item
                  key={role.id}
                  value={role.id}
                  className={`group text-left rounded-3xl border p-6 transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    active
                      ? 'border-primary bg-card ring-2 ring-ring shadow-[0_16px_40px_-20px_rgb(15_38_74/0.35)]'
                      : 'border-border/85 bg-card/60 hover:border-foreground/25 hover:bg-card'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <span
                      className={`flex h-11 w-11 items-center justify-center rounded-2xl transition-colors ${
                        active ? 'bg-primary text-primary-foreground' : 'bg-secondary text-foreground'
                      }`}
                    >
                      {role.icon}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`flex h-5 w-5 items-center justify-center rounded-full border transition-all ${
                        active ? 'border-primary bg-primary text-primary-foreground' : 'border-border'
                      }`}
                    >
                      {active && <Check size={12} strokeWidth={3} />}
                    </span>
                  </div>
                  <div className="mt-4 font-display text-lg font-semibold text-foreground">{role.title}</div>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{role.blurb}</p>
                </Radio.Item>
              );
            })}
          </RadioGroup>

          <div className="flex flex-col items-center gap-4">
            <Button variant="primary" size="lg" disabled={!selectedRole} onClick={onContinue}>
              Let&rsquo;s get started
              <ArrowRight size={18} aria-hidden="true" />
            </Button>
            <button
              type="button"
              onClick={onBrowseVisitor}
              className="min-h-11 text-sm font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground cursor-pointer"
            >
              Already have an account? Sign in later — or keep browsing as a visitor.
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/** The exhibitor's step-7 preview: the visitor-facing page inside a phone frame. */
export function VisitorPagePreview({
  companyName,
  welcomeMessage,
  standNumber,
  exhibitionName,
}: {
  companyName: string;
  welcomeMessage: string;
  standNumber: string;
  exhibitionName: string;
}) {
  return (
    <div className="mx-auto w-[260px] rounded-[2.2rem] border border-border bg-card p-3 shadow-[0_24px_60px_-30px_rgb(15_38_74/0.45)]">
      <div className="overflow-hidden rounded-[1.6rem] border border-border/70 bg-background">
        <div className="bg-primary px-4 pb-5 pt-4 text-primary-foreground">
          <p className="text-[10px] font-medium uppercase tracking-wider opacity-80">{exhibitionName || 'Exhibition'}</p>
          <p className="mt-1 font-display text-base font-semibold">{companyName || 'Your company'}</p>
          {standNumber && <p className="text-xs opacity-90">Stand {standNumber}</p>}
        </div>
        <div className="space-y-3 p-4">
          <p className="text-sm leading-relaxed text-foreground">
            {welcomeMessage || 'Welcome to our stand. Connect with our team to learn more.'}
          </p>
          <div className="space-y-2">
            {['Full name', 'Business email', 'Company'].map((field) => (
              <div key={field} className="rounded-lg border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
                {field}
              </div>
            ))}
          </div>
          <div className="rounded-lg bg-primary px-3 py-2 text-center text-xs font-semibold text-primary-foreground">
            Share my information
          </div>
        </div>
      </div>
    </div>
  );
}

export interface ObjectivesStepProps {
  selected: string[];
  onToggle: (objective: string) => void;
}

export const EXHIBITOR_OBJECTIVES = [
  { id: 'leads', label: 'Generate new leads' },
  { id: 'customers', label: 'Find new customers' },
  { id: 'existing', label: 'Meet existing customers' },
  { id: 'distributors', label: 'Find distributors' },
  { id: 'partnerships', label: 'Build partnerships' },
  { id: 'showcase', label: 'Showcase products' },
  { id: 'brand', label: 'Increase brand awareness' },
  { id: 'meetings', label: 'Arrange business meetings' },
  { id: 'markets', label: 'Explore new markets' },
] as const;

export const EXHIBITOR_SERVICES = [
  { id: 'construction', label: 'Stand design and construction' },
  { id: 'furniture', label: 'Furniture' },
  { id: 'electronics', label: 'Electronics' },
  { id: 'printing', label: 'Printing and branding' },
  { id: 'equipment', label: 'Equipment rental' },
  { id: 'transport', label: 'Transportation' },
  { id: 'accommodation', label: 'Accommodation' },
  { id: 'logistics', label: 'Logistics' },
] as const;

/** A responsive chip-grid picker shared by the objectives and services steps. */
export function ChipGrid({
  options,
  selected,
  onToggle,
  label,
}: {
  options: readonly { id: string; label: string }[];
  selected: string[];
  onToggle: (id: string) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const active = selected.includes(option.id);
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={active}
            onClick={() => onToggle(option.id)}
            className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              active
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-card text-foreground hover:border-foreground/30'
            }`}
          >
            {active && <Check size={14} strokeWidth={3} aria-hidden="true" />}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/** The miniature architectural stand visual that responds to stand inputs. */
export function StandVisual({ standNumber, openSides }: { standNumber: string; openSides: number }) {
  const sides = Math.max(0, Math.min(4, openSides));
  return (
    <div className="relative mx-auto w-full max-w-xs" aria-hidden="true">
      <div className="rounded-3xl border border-border bg-gradient-to-b from-[#f6f9ff] to-white p-6 shadow-[0_24px_60px_-32px_rgb(15_38_74/0.4)]">
        <div className="relative mx-auto h-40 w-40 [perspective:600px]">
          <div className="absolute inset-0 rounded-lg border-2 border-foreground/70 bg-card [transform:rotateX(55deg)_rotateZ(45deg)]" />
          {sides >= 1 && <div className="absolute left-0 top-1/2 h-0.5 w-8 -translate-y-1/2 rounded bg-[#3291ff] [transform:rotateX(55deg)_rotateZ(45deg)]" />}
          {sides >= 2 && <div className="absolute right-0 top-1/2 h-0.5 w-8 -translate-y-1/2 rounded bg-[#3291ff] [transform:rotateX(55deg)_rotateZ(45deg)]" />}
          {sides >= 3 && <div className="absolute left-1/2 top-0 h-8 w-0.5 -translate-x-1/2 rounded bg-[#3291ff] [transform:rotateX(55deg)_rotateZ(45deg)]" />}
          {sides >= 4 && <div className="absolute bottom-0 left-1/2 h-8 w-0.5 -translate-x-1/2 rounded bg-[#3291ff] [transform:rotateX(55deg)_rotateZ(45deg)]" />}
          <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full border border-border bg-card px-3 py-0.5 text-xs font-semibold text-foreground shadow-sm">
            {standNumber ? 'Stand ' + standNumber : 'Your stand'}
          </span>
        </div>
        <p className="mt-6 text-center text-xs text-muted-foreground">Illustrative preview — not an official floor plan</p>
      </div>
    </div>
  );
}

/** Icons for the exhibitor step rail. Exported for the flow's progress display. */
export const STEP_ICONS = {
  welcome: Sparkles,
  identity: Users,
  company: Building2,
  exhibition: MapPin,
  stand: MapPin,
  objectives: Target,
  visitor: Compass,
  qr: QrCode,
  services: Wrench,
  team: Users,
  review: ClipboardCheck,
} as const;
