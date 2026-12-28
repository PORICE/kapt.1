import { Button as UiButton } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea';
import React, { useId, useState } from 'react';
import { Paperclip, Send, X } from 'lucide-react';
import { notify } from '../design-system/components/Feedback';
import { getErrorMessage } from '../utils/errors';
import { Button, SemanticStatus } from '../design-system/components/Primitives';
import type { SemanticTone } from '../design-system/components/Primitives';
import {
  replySupportTicket,
  SUPPORT_ATTACHMENT_MAX_BYTES,
  SUPPORT_ATTACHMENT_MAX_COUNT,
  SUPPORT_SLA_HOURS,
} from '../firebase/phase5Service';
import type {
  SupportAttachment,
  SupportMessage,
  SupportTicket,
} from '../firebase/phase5Service';
import { formatDateTime, formatRelative, toIsoTimestamp, toTimestampMillis } from '../utils/format';
import { getTenantProfile } from '../tenant/tenantProfile';

/* ------------------------------------------------------------------ */
/* Conversation helpers                                               */
/* ------------------------------------------------------------------ */

const CANNED_REPLIES = [
  {
    id: 'outside-kapt',
    label: 'Refer to organiser or supplier',
    body: `${getTenantProfile().name} support handles account, billing and software questions. Please contact your organiser or supplier directly for physical services at the exhibition. If a ${getTenantProfile().name} feature is failing, tell us which page you were using.`,
  },
  {
    id: 'looking-now',
    label: 'Checking now',
    body: "Thanks for the details — we're checking this now and will update you within the response window.",
  },
  {
    id: 'need-reference',
    label: 'Request reference',
    body: `Which ${getTenantProfile().name} page were you on, what did you click and what message appeared? Please leave out passwords and payment details.`,
  },
  {
    id: 'routed',
    label: 'Routed to specialist',
    body: "This has been routed to the specialist team. No further action is needed from you right now; we'll confirm once they respond.",
  },
  {
    id: 'fixed',
    label: 'Fix applied',
    body: "We've applied the fix. Please refresh and confirm everything now looks correct from your side.",
  },
  {
    id: 'need-screenshot',
    label: 'Request screenshot',
    body: "We haven't been able to reproduce this yet. A screenshot of the error (or the screen you're on) would help us investigate.",
  },
];

/** ISO string for payloads, falling back to "now" when the source is unreadable. */
function toIsoString(value: unknown): string {
  return toIsoTimestamp(value) ?? new Date().toISOString();
}

function formatDuration(millis: number): string {
  const totalMinutes = Math.max(1, Math.round(millis / 60_000));
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours < 24) return minutes ? `${hours}h ${minutes}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  const remainingHours = hours % 24;
  return remainingHours ? `${days}d ${remainingHours}h` : `${days}d`;
}

export interface SupportSlaState {
  tone: SemanticTone;
  label: string;
}

/** First-response / resolution SLA state derived from the ticket timestamps. */
export function supportSlaState(ticket: SupportTicket): SupportSlaState | null {
  const created = toTimestampMillis(ticket.createdAt);
  if (created === null) return null;

  if (ticket.status === 'Resolved') {
    const resolvedAt = toTimestampMillis(ticket.resolvedAt);
    return {
      tone: 'success',
      label: resolvedAt ? `Resolved ${formatRelative(resolvedAt)}` : 'Resolved',
    };
  }

  const target = SUPPORT_SLA_HOURS[ticket.priority];
  const now = Date.now();
  const firstResponseAt = toTimestampMillis(ticket.firstResponseAt);

  if (firstResponseAt === null) {
    const due = created + target.firstResponse * 3_600_000;
    const remaining = due - now;
    return remaining < 0
      ? { tone: 'danger', label: `First response overdue ${formatDuration(-remaining)}` }
      : {
          tone: remaining < 2 * 3_600_000 ? 'warning' : 'neutral',
          label: `First response due in ${formatDuration(remaining)}`,
        };
  }

  const due = created + target.resolution * 3_600_000;
  const remaining = due - now;
  return remaining < 0
    ? { tone: 'danger', label: `Resolution overdue ${formatDuration(-remaining)}` }
    : {
        tone: remaining < 4 * 3_600_000 ? 'warning' : 'info',
        label: `Resolution due in ${formatDuration(remaining)}`,
      };
}

export function SupportSlaBadge({ ticket }: { ticket: SupportTicket }) {
  const state = supportSlaState(ticket);
  if (!state) return null;
  return <SemanticStatus tone={state.tone} label={state.label} />;
}

/** Thread for new tickets, plus a synthetic thread for legacy one-shot records. */
export function supportThreadMessages(ticket: SupportTicket): SupportMessage[] {
  const existing = [...(ticket.messages ?? [])].sort(
    (a, b) => (Date.parse(a.createdAt) || 0) - (Date.parse(b.createdAt) || 0)
  );
  if (existing.length > 0) return existing;

  const legacy: SupportMessage[] = [
    {
      id: `${ticket.id}-legacy-initial`,
      authorUid: ticket.requesterUid,
      authorName: ticket.requesterName,
      authorRole: 'customer',
      body: ticket.description,
      createdAt: toIsoString(ticket.createdAt),
    },
  ];

  if (ticket.resolutionNotes?.trim()) {
    legacy.push({
      id: `${ticket.id}-legacy-resolution`,
      authorUid: 'kapt-support',
      authorName: ticket.assignedTeam || `${getTenantProfile().name} Support`,
      authorRole: 'kapt',
      body: ticket.resolutionNotes.trim(),
      createdAt: toIsoString(ticket.updatedAt ?? ticket.createdAt),
    });
  }

  return legacy;
}

/* ------------------------------------------------------------------ */
/* Attachments                                                        */
/* ------------------------------------------------------------------ */

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === 'string'
        ? resolve(reader.result)
        : reject(new Error('The selected file could not be read.'));
    reader.onerror = () => reject(reader.error ?? new Error('The selected file could not be read.'));
    reader.readAsDataURL(file);
  });
}

export function SupportAttachmentPicker({
  id,
  value,
  onChange,
  disabled,
}: {
  id: string;
  value: SupportAttachment[];
  onChange: (next: SupportAttachment[]) => void;
  disabled?: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);

  const handleFiles = async (fileList: FileList | null) => {
    const files = Array.from(fileList ?? []);
    if (files.length === 0) return;
    setError(null);

    if (value.length + files.length > SUPPORT_ATTACHMENT_MAX_COUNT) {
      setError(`You can attach up to ${SUPPORT_ATTACHMENT_MAX_COUNT} files per message.`);
      return;
    }

    setReading(true);
    const next = [...value];
    const rejected: string[] = [];

    for (const file of files) {
      if (file.size > SUPPORT_ATTACHMENT_MAX_BYTES) {
        rejected.push(
          `${file.name} is ${Math.ceil(file.size / 1024)} KB — the limit is ${Math.round(
            SUPPORT_ATTACHMENT_MAX_BYTES / 1024
          )} KB.`
        );
        continue;
      }
      try {
        const dataUrl = await readFileAsDataUrl(file);
        next.push({
          name: file.name.slice(0, 80),
          type: file.type || 'application/octet-stream',
          size: file.size,
          dataUrl,
        });
      } catch {
        rejected.push(`${file.name} could not be read.`);
      }
    }

    setReading(false);
    if (next.length !== value.length) onChange(next);
    if (rejected.length > 0) setError(rejected.join(' '));
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <label
          htmlFor={id}
          className={`inline-flex items-center gap-2 min-h-11 px-4 rounded-md border border-border bg-card text-sm font-medium cursor-pointer focus-within:ring-2 focus-within:ring-ring ${
            disabled || reading ? 'opacity-60 pointer-events-none' : 'hover:bg-background'
          }`}
        >
          <Paperclip className="w-3.5 h-3.5" aria-hidden="true" />
          {reading ? 'Reading…' : 'Attach files'}
        </label>
        <input
          id={id}
          type="file"
          multiple
          disabled={disabled || reading}
          onChange={(event) => {
            void handleFiles(event.currentTarget.files);
            event.currentTarget.value = '';
          }}
          className="sr-only"
        />
        <span className="text-sm text-subtle">
          Up to {SUPPORT_ATTACHMENT_MAX_COUNT} files · {Math.round(SUPPORT_ATTACHMENT_MAX_BYTES / 1024)} KB each
        </span>
      </div>

      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Attached files">
          {value.map((file, index) => (
            <li
              key={`${file.name}-${index}`}
              className="inline-flex items-center gap-2 rounded-md border border-border bg-background px-2 py-1 text-sm text-foreground"
            >
              <Paperclip className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span className="max-w-[160px] truncate">{file.name}</span>
              <UiButton variant="ghost" size="icon"
                type="button"
                aria-label={`Remove ${file.name}`}
                onClick={() => onChange(value.filter((_, i) => i !== index))}
                className="text-subtle hover:text-danger cursor-pointer"
              >
                <X className="w-3 h-3" aria-hidden="true" />
              </UiButton>
            </li>
          ))}
        </ul>
      )}

      {error && (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

function SupportAttachmentList({ attachments }: { attachments?: SupportAttachment[] }) {
  if (!attachments?.length) return null;
  return (
    <ul className="mt-2 flex flex-wrap gap-2">
      {attachments.map((file, index) => (
        <li key={`${file.name}-${index}`}>
          <a
            href={file.dataUrl}
            download={file.name}
            className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-2 py-1 text-sm font-medium text-brand hover:underline"
          >
            <Paperclip className="w-3 h-3" aria-hidden="true" />
            {file.name}
            <span className="text-subtle">({Math.max(1, Math.round(file.size / 1024))} KB)</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* Thread & composer                                                  */
/* ------------------------------------------------------------------ */

export function SupportThread({ ticket }: { ticket: SupportTicket }) {
  const messages = supportThreadMessages(ticket);

  return (
    <div className="space-y-2" aria-label="Support conversation">
      {messages.map((message) => {
        const isKapt = message.authorRole === 'kapt';
        return (
          <article
            key={message.id}
            className={`rounded-lg border p-4 ${
              isKapt
                ? 'border-info-soft bg-info-soft'
                : 'border-border bg-card'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-2">
              <div className="text-sm font-semibold text-foreground">
                {message.authorName}
                <span className="ml-2 font-normal text-subtle">
                  {isKapt ? `${getTenantProfile().name} Support` : 'Customer'}
                </span>
              </div>
              <time
                dateTime={toIsoTimestamp(message.createdAt) ?? undefined}
                title={formatDateTime(message.createdAt)}
                className="text-sm text-subtle"
              >
                {formatRelative(message.createdAt)}
              </time>
            </div>
            {message.body && (
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                {message.body}
              </p>
            )}
            <SupportAttachmentList attachments={message.attachments} />
          </article>
        );
      })}
    </div>
  );
}

export function SupportComposer({
  ticket,
  authorRole,
  authorUid,
  authorName,
  onSent,
}: {
  ticket: SupportTicket;
  authorRole: 'customer' | 'kapt';
  authorUid: string;
  authorName: string;
  onSent: () => Promise<void> | void;
}) {
  const id = useId();
  const [body, setBody] = useState('');
  const [attachments, setAttachments] = useState<SupportAttachment[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showComposer, setShowComposer] = useState(false);

  React.useEffect(() => {
    setShowComposer(false);
  }, [ticket.id]);

  const isKapt = authorRole === 'kapt';
  const canSend = body.trim().length > 0 || attachments.length > 0;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSend || sending) return;
    setSending(true);
    setError(null);
    try {
      await replySupportTicket({
        ticket,
        authorUid,
        authorName,
        authorRole,
        body: body.trim(),
        attachments,
        actorUid: authorUid,
        actorName: authorName,
      });
      setBody('');
      setAttachments([]);
      notify.success(isKapt ? 'Reply sent to the customer.' : 'Reply added to the ticket.');
      await onSent();
      setShowComposer(false);
    } catch (err) {
      const message = getErrorMessage(err);
      setError(message);
      notify.error(message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-2">
      {showComposer ? (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          aria-expanded
          onClick={() => { setShowComposer(false); setError(null); }}
        >
          Close reply
        </Button>
      ) : (
        <Button
          type="button"
          variant="primary"
          size="sm"
          data-create=""
          aria-expanded={false}
          onClick={() => setShowComposer(true)}
        >
          {isKapt ? 'Reply to customer' : 'Add a reply'}
        </Button>
      )}

      {showComposer && (
    <form data-reveal="" onSubmit={handleSubmit} className="space-y-2">
      {isKapt && (
        <div>
          <label htmlFor={`${id}-canned`} className="mb-1 block text-sm font-medium text-muted-foreground">
            Canned reply
          </label>
          <select
            id={`${id}-canned`}
            value=""
            onChange={(event) => {
              const canned = CANNED_REPLIES.find((item) => item.id === event.target.value);
              if (!canned) return;
              setBody((current) => (current.trim() ? `${current.trim()}\n\n${canned.body}` : canned.body));
            }}
            className="w-full min-h-11 px-3 rounded-lg border border-border bg-card text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer"
          >
            <option value="">Insert a standard reply…</option>
            {CANNED_REPLIES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label htmlFor={`${id}-body`} className="mb-1 block text-sm font-medium text-muted-foreground">
          {isKapt ? 'Reply to customer' : 'Add a reply'}
        </label>
        <Textarea
          id={`${id}-body`}
          rows={3}
          maxLength={2000}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder={
            isKapt
              ? 'Explain what you checked, what changed, and the next step…'
              : 'Add any detail that helps the support team…'
          }
          className="w-full p-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      <SupportAttachmentPicker
        id={`${id}-files`}
        value={attachments}
        onChange={setAttachments}
        disabled={sending}
      />

      {error && (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm text-subtle">
          {isKapt
            ? 'Replies are logged in-app; no external email is sent.'
            : `Replies are stored on the ticket and visible to ${getTenantProfile().name} Support.`}
        </span>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => { setShowComposer(false); setError(null); }}
          >
            Cancel
          </Button>
          <Button type="submit" variant={isKapt ? 'primary' : 'secondary'} size="sm" disabled={!canSend || sending}>
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            {sending ? 'Sending…' : isKapt ? 'Send reply' : 'Add reply'}
          </Button>
        </div>
      </div>
    </form>
      )}
    </div>
  );
}

/** Millisecond timestamp for Firestore Timestamp, Date, number, or ISO string values. */
export function supportTimeMillis(value: unknown): number | null {
  return toTimestampMillis(value);
}
