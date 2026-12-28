import React, { useEffect, useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { ValidatedForm, FormField } from '@/components/ValidatedForm';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button, CardHeader, Skeleton, SurfaceCard } from '../design-system/components/Primitives';
import { notify } from '../design-system/components/Feedback';
import { LoadFailure } from './LoadFailure';
import { getErrorMessage } from '../utils/errors';
import {
  applyTenantDocument,
  applyTenantTheme,
  getTenantProfile,
  normalizeTenant,
  setTenantProfile,
  type TenantProfile,
} from '../tenant/tenantProfile';
import {
  createTenantProfile,
  getTenantProfileDocument,
  listTenantProfiles,
  saveTenantProfile,
  type TenantProfileDraft,
  type TenantProfileSummary,
} from '../firebase/tenantService';
import { useAuth } from '../firebase/authContext';

interface FormState {
  name: string;
  wordmark: string;
  tagline: string;
  description: string;
  logoUrl: string;
  markUrl: string;
  faviconUrl: string;
  supportEmail: string;
  emailDomain: string;
  primary: string;
  accent: string;
}

const emptyForm: FormState = {
  name: '',
  wordmark: '',
  tagline: '',
  description: '',
  logoUrl: '',
  markUrl: '',
  faviconUrl: '',
  supportEmail: '',
  emailDomain: '',
  primary: '',
  accent: '',
};

const fromProfile = (profile: TenantProfile): FormState => ({
  name: profile.name,
  wordmark: profile.wordmark,
  tagline: profile.tagline,
  description: profile.description,
  logoUrl: profile.logoUrl,
  markUrl: profile.markUrl,
  faviconUrl: profile.faviconUrl.startsWith('data:') ? '' : profile.faviconUrl,
  supportEmail: profile.supportEmail,
  emailDomain: profile.emailDomain,
  primary: profile.colors.primary,
  accent: profile.colors.accent,
});

const textValue = (value: unknown) => (typeof value === 'string' ? value : '');

const fromDocument = (data: Record<string, unknown> | null, profile: TenantProfile): FormState => {
  if (!data) return fromProfile(profile);
  const colors = data.colors && typeof data.colors === 'object'
    ? (data.colors as Record<string, unknown>)
    : {};
  return {
    name: textValue(data.name),
    wordmark: textValue(data.wordmark),
    tagline: textValue(data.tagline),
    description: textValue(data.description),
    logoUrl: textValue(data.logoUrl),
    markUrl: textValue(data.markUrl),
    faviconUrl: textValue(data.faviconUrl),
    supportEmail: textValue(data.supportEmail),
    emailDomain: textValue(data.emailDomain),
    primary: textValue(colors.primary),
    accent: textValue(colors.accent),
  };
};

const cleanForm = (form: FormState): FormState => ({
  ...form,
  name: form.name.trim(),
  wordmark: form.wordmark.trim(),
  tagline: form.tagline.trim(),
  description: form.description.trim(),
  logoUrl: form.logoUrl.trim(),
  markUrl: form.markUrl.trim(),
  faviconUrl: form.faviconUrl.trim(),
  supportEmail: form.supportEmail.trim().toLowerCase(),
  emailDomain: form.emailDomain.trim().toLowerCase(),
  primary: form.primary.trim(),
  accent: form.accent.trim(),
});

const toDraft = (form: FormState): TenantProfileDraft => {
  const clean = cleanForm(form);
  return {
    name: clean.name,
    wordmark: clean.wordmark,
    tagline: clean.tagline,
    description: clean.description,
    logoUrl: clean.logoUrl,
    markUrl: clean.markUrl,
    faviconUrl: clean.faviconUrl,
    supportEmail: clean.supportEmail,
    emailDomain: clean.emailDomain,
    colors: { primary: clean.primary, accent: clean.accent },
  };
};

const urlHint = 'Use an https:// link, a / path, or a base64 image.';
const isTenantUrl = (value: string) => {
  if (/^data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/i.test(value)) return true;
  if (value.startsWith('/')) return !value.startsWith('//') && !/\s/.test(value);
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && Boolean(url.hostname) && !/\s/.test(value);
  } catch {
    return false;
  }
};

const currentSummary = (): TenantProfileSummary => {
  const profile = getTenantProfile();
  return {
    id: profile.id,
    name: profile.name,
    wordmark: profile.wordmark,
    emailDomain: profile.emailDomain,
  };
};

export function TenantSettingsPanel() {
  const { user } = useAuth();
  const currentTenantId = getTenantProfile().id;
  const [profiles, setProfiles] = useState<TenantProfileSummary[]>(() => [currentSummary()]);
  const [profilesError, setProfilesError] = useState('');
  const [selectedId, setSelectedId] = useState(() => getTenantProfile().id);
  const [creating, setCreating] = useState(false);
  const [newId, setNewId] = useState('');
  const [form, setForm] = useState<FormState>(() => fromProfile(getTenantProfile()));
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reload, setReload] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [formError, setFormError] = useState('');

  const refreshProfiles = async () => {
    try {
      const list = await listTenantProfiles();
      const current = currentSummary();
      const others = list
        .filter((item) => item.id !== current.id)
        .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
      setProfiles([current, ...others]);
      setProfilesError('');
    } catch (error) {
      setProfilesError(getErrorMessage(error));
    }
  };

  useEffect(() => {
    void refreshProfiles();
  }, []);

  useEffect(() => {
    if (creating) {
      setLoading(false);
      setLoadError('');
      return;
    }
    let active = true;
    setLoading(true);
    setLoadError('');
    const fallback = selectedId === getTenantProfile().id
      ? getTenantProfile()
      : normalizeTenant(selectedId, null);
    getTenantProfileDocument(selectedId)
      .then((data) => {
        if (!active) return;
        setForm(fromDocument(data, fallback));
      })
      .catch((error) => {
        if (active) setLoadError(getErrorMessage(error));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedId, creating, reload]);

  const preview = useMemo(() => normalizeTenant(selectedId, { ...toDraft(form) }), [selectedId, form]);

  const selectProfile = (id: string) => {
    setCreating(false);
    setSelectedId(id);
    setFormError('');
    setSaved(false);
    setLoading(true);
  };

  const startCreate = () => {
    setCreating(true);
    setNewId('');
    setForm({ ...emptyForm });
    setFormError('');
    setSaved(false);
    setLoadError('');
    setLoading(false);
  };

  const updateField = (key: keyof FormState) => (
    event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const value = event.target.value;
    setForm((current) => ({ ...current, [key]: value }));
    setSaved(false);
    setFormError('');
  };

  const updateNewId = (event: React.ChangeEvent<HTMLInputElement>) => {
    setNewId(event.target.value);
    setSaved(false);
    setFormError('');
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user) return;
    const isNew = creating;
    const tenantId = isNew ? newId.trim() : selectedId;
    if (isNew) {
      if (!/^[a-zA-Z0-9_-]{1,60}$/.test(tenantId)) {
        setFormError('Tenant ID: use 1 to 60 letters, numbers, hyphens or underscores.');
        return;
      }
      if (profiles.some((item) => item.id === tenantId)) {
        setFormError('Tenant ID: a tenant profile with this ID already exists.');
        return;
      }
    }
    const draft = toDraft(form);
    if (draft.emailDomain && !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(draft.emailDomain)) {
      setFormError('Email domain: use a domain, such as acme.example.');
      return;
    }
    if (draft.supportEmail && !/^[^@\s/]+@[^@\s/]+\.[^@\s/]+$/.test(draft.supportEmail)) {
      setFormError('Support email: use a complete email address, such as support@acme.example.');
      return;
    }
    for (const [label, value] of [
      ['Full logo URL', draft.logoUrl],
      ['Mark URL', draft.markUrl],
      ['Favicon URL', draft.faviconUrl],
    ]) {
      if (value && !isTenantUrl(value)) {
        setFormError(label + ': use an https:// link, a / path, or a base64 image.');
        return;
      }
    }
    setFormError('');
    setSaving(true);
    setSaved(false);
    try {
      const updated = isNew
        ? await createTenantProfile(tenantId, draft, user.uid)
        : await saveTenantProfile(tenantId, draft, user.uid);
      setForm((current) => cleanForm(current));
      const isCurrent = tenantId === getTenantProfile().id;
      if (isCurrent) {
        setTenantProfile(updated);
        applyTenantTheme(updated);
        applyTenantDocument(updated);
        window.dispatchEvent(new Event('kapt:tenant-updated'));
      }
      if (isNew) {
        setNewId('');
        setCreating(false);
        setSelectedId(tenantId);
      }
      setSaved(true);
      void refreshProfiles();
      notify.success(
        isNew ? 'Tenant profile created' : 'Tenant settings saved',
        isCurrent
          ? 'The profile is saved in Firestore and applied to this session.'
          : `The profile is saved in Firestore under tenants/${tenantId}. This session keeps its current branding.`
      );
    } catch (error) {
      notify.error('Could not save tenant settings', getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SurfaceCard className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full" />
      </SurfaceCard>
    );
  }

  if (loadError) {
    return (
      <LoadFailure
        operation="tenant settings"
        error={loadError}
        retry={() => {
          setSaved(false);
          setReload((value) => value + 1);
        }}
      />
    );
  }

  const isCurrent = !creating && selectedId === currentTenantId;
  const editorTitle = creating ? 'New tenant profile' : `${preview.name} tenant profile`;
  const editorSubtitle = creating
    ? `Creates a new Firestore document under tenants/${newId.trim() || '{id}'}. This session keeps its current tenant.`
    : isCurrent
      ? `Firestore document: tenants/${selectedId}. Changes apply to this tenant.`
      : `Firestore document: tenants/${selectedId}. This is not the current tenant. Saving updates Firestore only.`;
  const savedMessage = isCurrent
    ? 'Saved in Firestore and applied to this session.'
    : 'Saved in Firestore. This is not the current tenant, so this session keeps its current branding.';

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
      <SurfaceCard className="space-y-4">
        <CardHeader title="Tenant profiles" subtitle="Select a profile to view or edit." />
        <Button variant="secondary" size="sm" className="w-full" onClick={startCreate}>
          <Plus size={16} aria-hidden="true" />
          New tenant profile
        </Button>
        {profilesError && (
          <div role="alert" className="space-y-2 text-sm text-danger">
            <p>{profilesError}</p>
            <Button variant="ghost" size="sm" onClick={() => void refreshProfiles()}>
              Retry
            </Button>
          </div>
        )}
        <div className="space-y-2">
          {profiles.map((profile) => {
            const selected = !creating && selectedId === profile.id;
            const current = profile.id === currentTenantId;
            return (
              <button
                key={profile.id}
                type="button"
                aria-current={selected ? 'true' : undefined}
                onClick={() => selectProfile(profile.id)}
                className={`flex min-h-11 w-full flex-col items-start gap-2 rounded-xl border px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  selected ? 'border-primary bg-secondary' : 'border-border hover:bg-secondary'
                }`}
              >
                <span className="flex w-full items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium text-foreground">{profile.name}</span>
                  {current && <span className="shrink-0 text-xs text-muted-foreground">Current</span>}
                </span>
                <span className="text-xs text-muted-foreground">
                  {profile.id} · {profile.emailDomain}
                </span>
              </button>
            );
          })}
        </div>
      </SurfaceCard>

      <SurfaceCard className="space-y-4">
        <CardHeader title={editorTitle} subtitle={editorSubtitle} />

        <div className="space-y-2 rounded-xl border border-border bg-secondary/50 p-4">
          <div className="text-sm text-muted-foreground">Live preview</div>
          <div className="flex flex-wrap items-center gap-2">
            {preview.logoUrl ? (
              <img
                src={preview.logoUrl}
                alt={preview.name}
                className="h-8 w-auto max-w-[200px] object-contain"
              />
            ) : (
              <>
                {preview.markUrl ? (
                  <img
                    src={preview.markUrl}
                    alt=""
                    aria-hidden="true"
                    className="h-8 w-8 rounded-full object-contain"
                  />
                ) : null}
                <span className="font-display text-2xl font-semibold tracking-[-0.035em] text-foreground">
                  {preview.wordmark}
                </span>
              </>
            )}
            <span
              className="h-4 w-4 rounded-full border border-border"
              style={{ backgroundColor: preview.colors.primary }}
              title={'Primary colour ' + preview.colors.primary}
            />
            <span
              className="h-4 w-4 rounded-full border border-border"
              style={{ backgroundColor: preview.colors.accent }}
              title={'Accent colour ' + preview.colors.accent}
            />
          </div>
          <p className="text-sm text-foreground">
            {preview.name} — {preview.tagline}
          </p>
          <p className="text-sm text-muted-foreground">{preview.supportEmail}</p>
        </div>

        <ValidatedForm onSubmit={handleSubmit} className="space-y-4">
          {formError && <p role="alert" className="rounded-xl bg-danger-soft p-4 text-sm text-foreground">{formError}</p>}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-4">
              <h2 className="font-display text-lg font-semibold text-foreground">Brand text</h2>
              {creating && (
                <FormField label="Tenant ID" hint="1 to 60 letters, numbers, hyphens or underscores. Used in tenants/{id}.">
                  <Input id="tenant-id" maxLength={60} value={newId} onChange={updateNewId} />
                </FormField>
              )}
              <FormField label="Tenant name" hint="Leave blank to use KAPT.">
                <Input id="tenant-name" maxLength={60} value={form.name} onChange={updateField('name')} />
              </FormField>
              <FormField label="Wordmark" hint="Leave blank to use the tenant name, or kapt. for KAPT.">
                <Input id="tenant-wordmark" maxLength={40} value={form.wordmark} onChange={updateField('wordmark')} />
              </FormField>
              <FormField label="Tagline" hint="Leave blank to use the KAPT tagline.">
                <Input id="tenant-tagline" maxLength={120} value={form.tagline} onChange={updateField('tagline')} />
              </FormField>
              <FormField label="Description" hint="Used for the page description. Up to 300 characters.">
                <Textarea
                  id="tenant-description"
                  rows={3}
                  maxLength={300}
                  value={form.description}
                  onChange={updateField('description')}
                />
              </FormField>
            </div>

            <div className="space-y-4">
              <h2 className="font-display text-lg font-semibold text-foreground">Contact and colours</h2>
              <FormField label="Email domain" hint="Used for sender addresses. Example: acme.example">
                <Input
                  id="tenant-domain"
                  maxLength={120}
                  value={form.emailDomain}
                  onChange={updateField('emailDomain')}
                />
              </FormField>
              <FormField label="Support email" hint="Leave blank to use support@<emailDomain>.">
                <Input
                  id="tenant-support-email"
                  type="email"
                  maxLength={160}
                  value={form.supportEmail}
                  onChange={updateField('supportEmail')}
                />
              </FormField>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Primary colour" hint="Six-digit hex, such as #121212.">
                  <Input
                    id="tenant-primary"
                    maxLength={7}
                    pattern="^#[0-9a-fA-F]{6}$"
                    title="Use a six-digit hex colour, such as #121212."
                    value={form.primary}
                    onChange={updateField('primary')}
                  />
                </FormField>
                <FormField label="Accent colour" hint="Six-digit hex, such as #2455EE.">
                  <Input
                    id="tenant-accent"
                    maxLength={7}
                    pattern="^#[0-9a-fA-F]{6}$"
                    title="Use a six-digit hex colour, such as #2455EE."
                    value={form.accent}
                    onChange={updateField('accent')}
                  />
                </FormField>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <h2 className="font-display text-lg font-semibold text-foreground">Logos and icons</h2>
            <div className="grid gap-4 lg:grid-cols-3">
              <FormField label="Full logo URL" hint={urlHint + ' Replaces the whole logo.'}>
                <Input
                  id="tenant-logo-url"
                  maxLength={600}
                  value={form.logoUrl}
                  onChange={updateField('logoUrl')}
                />
              </FormField>
              <FormField label="Mark URL" hint={urlHint + ' Keeps the wordmark text.'}>
                <Input
                  id="tenant-mark-url"
                  maxLength={600}
                  value={form.markUrl}
                  onChange={updateField('markUrl')}
                />
              </FormField>
              <FormField label="Favicon URL" hint={urlHint + ' Leave blank for the KAPT icon.'}>
                <Input
                  id="tenant-favicon-url"
                  maxLength={600}
                  value={form.faviconUrl}
                  onChange={updateField('faviconUrl')}
                />
              </FormField>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
            <p className="text-sm text-muted-foreground" role="status">
              {saved ? savedMessage : 'Leave optional fields blank to keep the KAPT fallback.'}
            </p>
            <Button type="submit" loading={saving}>
              {creating ? 'Create tenant profile' : 'Save tenant settings'}
            </Button>
          </div>
        </ValidatedForm>
      </SurfaceCard>
    </div>
  );
}
