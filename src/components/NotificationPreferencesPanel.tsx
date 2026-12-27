import { useEffect, useState } from 'react';
import { Bell, Mail, Smartphone } from 'lucide-react';
import { Button, CardHeader, SurfaceCard } from '@/design-system/components/Primitives';
import { notify } from '@/design-system/components/Feedback';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  listNotificationPreferences,
  saveNotificationPreferences,
  type NotificationCategory,
  type NotificationPreferences,
} from '@/firebase/notificationService';

const CATEGORY_LABELS: Record<NotificationCategory, string> = {
  messages: 'Messages & conversations',
  leads: 'Leads & enquiries',
  appointments: 'Appointments & meetings',
  projects: 'Projects & quotations',
  payments: 'Payments & invoices',
  announcements: 'Announcements & instructions',
  support: 'Support & disputes',
  reports: 'Reports & exports',
  orders: 'Orders & deliveries',
  system: 'System & security alerts',
};

const CATEGORY_ORDER: NotificationCategory[] = [
  'messages', 'leads', 'appointments', 'projects', 'payments',
  'announcements', 'support', 'reports', 'orders', 'system',
];

function Toggle({ label, checked, onChange, disabled = false }: {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className="flex min-h-11 items-center gap-2 text-sm text-foreground cursor-pointer">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="size-4 shrink-0 accent-primary focus-visible:ring-2 focus-visible:ring-ring"
      />
      <span>{label}</span>
    </label>
  );
}

export function NotificationPreferencesPanel({ uid }: { uid: string }) {
  const [preferences, setPreferences] = useState<NotificationPreferences>({
    ...DEFAULT_NOTIFICATION_PREFERENCES,
    uid,
  });
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    void listNotificationPreferences(uid).then((loaded) => {
      if (active) { setPreferences(loaded); setLoaded(true); }
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [uid]);

  if (failed) return <p role="alert">Could not load preferences. Close and reopen to retry.</p>;
  if (!loaded) return <p role="status">Loading preferences…</p>;

  const handleSave = async () => {
    const { enabled, start, end } = preferences.quietHours;
    if (enabled && (!start || !end || start === end)) {
      notify.error('Choose different start and end times for quiet hours.');
      return;
    }
    setSaving(true);
    try {
      await saveNotificationPreferences({
        ...preferences,
        quietHours: { enabled, start: start || '22:00', end: end || '07:00' },
      });
      notify.success('Notification preferences saved');
    } catch {
      notify.error('Could not save notification preferences.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <SurfaceCard className="flex flex-col gap-4 p-4">
        <CardHeader
          title="Delivery channels"
          subtitle="Security, account and mandatory exhibition messages are always delivered."
        />
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="flex flex-col gap-2 rounded-xl border border-border bg-background/60 p-4">
            <span className="flex items-center gap-2 text-sm font-semibold text-foreground"><Bell size={16} aria-hidden="true" /> In-app</span>
            <Toggle label="Centre and badges" checked={preferences.channels.inApp}
              onChange={(inApp) => setPreferences((prev) => ({ ...prev, channels: { ...prev.channels, inApp } }))} />
          </div>
          <div className="flex flex-col gap-2 rounded-xl border border-border bg-background/60 p-4">
            <span className="flex items-center gap-2 text-sm font-semibold text-foreground"><Mail size={16} aria-hidden="true" /> Email</span>
            <Toggle label="Activity summaries" checked={preferences.channels.email}
              onChange={(email) => setPreferences((prev) => ({ ...prev, channels: { ...prev.channels, email } }))} />
            <p className="text-xs text-muted-foreground">Individual chat messages are not emailed.</p>
          </div>
          <div className="flex flex-col gap-2 rounded-xl border border-border bg-background/60 p-4">
            <span className="flex items-center gap-2 text-sm font-semibold text-foreground"><Smartphone size={16} aria-hidden="true" /> Push</span>
            <Toggle label="Browser push" checked={preferences.channels.push}
              onChange={(push) => setPreferences((prev) => ({ ...prev, channels: { ...prev.channels, push } }))} />
          </div>
        </div>
      </SurfaceCard>

      <SurfaceCard className="flex flex-col gap-4 p-4">
        <CardHeader title="Topics" subtitle="Choose which activity appears in your notification centre." />
        <div className="grid gap-2 sm:grid-cols-2">
          {CATEGORY_ORDER.map((category) => {
            const mandatory = category === 'announcements' || category === 'system' || category === 'support';
            return (
              <Toggle
                key={category}
                label={CATEGORY_LABELS[category]}
                checked={mandatory || preferences.categories[category]}
                disabled={mandatory}
                onChange={(value) => setPreferences((prev) => ({
                  ...prev,
                  categories: { ...prev.categories, [category]: value },
                }))}
              />
            );
          })}
        </div>
      </SurfaceCard>

      <SurfaceCard className="flex flex-col gap-4 p-4">
        <CardHeader
          title="Quiet hours"
          subtitle="Non-critical notifications received during quiet hours stay in your centre without raising a badge."
        />
        <Toggle
          label="Enable quiet hours"
          checked={preferences.quietHours.enabled}
          onChange={(enabled) => setPreferences((prev) => ({
            ...prev,
            quietHours: { ...prev.quietHours, enabled },
          }))}
        />
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            Start
            <input
              type="time"
              disabled={!preferences.quietHours.enabled}
              value={preferences.quietHours.start}
              onChange={(event) => setPreferences((prev) => ({
                ...prev,
                quietHours: { ...prev.quietHours, start: event.target.value },
              }))}
              className="min-h-11 rounded-lg border border-border bg-background px-2 text-sm text-foreground"
            />
          </label>
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            End
            <input
              type="time"
              disabled={!preferences.quietHours.enabled}
              value={preferences.quietHours.end}
              onChange={(event) => setPreferences((prev) => ({
                ...prev,
                quietHours: { ...prev.quietHours, end: event.target.value },
              }))}
              className="min-h-11 rounded-lg border border-border bg-background px-2 text-sm text-foreground"
            />
          </label>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">
            Muted conversations: {preferences.mutedConversations.length === 0
              ? 'None'
              : preferences.mutedConversations.join(', ')}
          </p>
        </div>
        <div className="flex justify-end">
          <Button variant="primary" size="sm" disabled={saving} onClick={handleSave}>
            {saving ? 'Saving…' : 'Save preferences'}
          </Button>
        </div>
      </SurfaceCard>
    </div>
  );
}

export default NotificationPreferencesPanel;
