import {useDraft} from './useDraft'
import { MovingRow } from '@/components/motion/MovingRow'
import { Button as UiButton } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { notify } from '../design-system/components/Feedback';
import { getTenantProfile } from '../tenant/tenantProfile';
import { getErrorMessage } from '../utils/errors';
import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, HelpCircle, MessageSquarePlus, Search, Send } from 'lucide-react';
import { useAuth } from '../firebase/authContext';
import {
  createSupportTicket,
  listMySupportTickets,
  subscribeMySupportTickets,
  getSupportFaqs,
  SUPPORT_TICKET_CATEGORIES,
  SupportTicket,
  SupportTicketCategory,
  SupportTicketPriority,
} from '../firebase/phase5Service';
import {
  Button,
  CardHeader,
  EmptyState,
  ErrorState,
  Field,
  fieldControlProps,
  LoadingState,
  SegmentedTabs,
  SemanticStatus,
  SurfaceCard,
} from '../design-system/components/Primitives';
import {
  SupportAttachmentPicker,
  SupportComposer,
  SupportSlaBadge,
  SupportThread,
  supportTimeMillis,
} from './SupportConversation';
import type { SupportAttachment } from '../firebase/phase5Service';
import { formatNumber, formatRelative } from '../utils/format';

const CustomerDesk = React.lazy(() => import('./CustomerCare').then(module=>({default:module.CustomerDesk})))
type SupportView = 'care' | 'faq' | 'new' | 'tickets';

export function SupportCenterPanel({
  role,
  initialTicketId,
  page,
  organisationName,
  exhibitionName,
  eventId,
  workspaceId,
  onClose,
}: {
  initialTicketId?: string;
  page:string;
  role: 'organiser' | 'exhibitor' | 'partner';
  organisationName: string;
  exhibitionName?: string;
  eventId?: string;
  workspaceId?: string;
  onClose: () => void;
}) {
  const { user } = useAuth();
  const [view, setView] = useState<SupportView>(initialTicketId ? 'tickets' : 'faq');
  const [faqQuery, setFaqQuery] = useState('');
  const browser = navigator.userAgent.match(/Edg|Firefox|Chrome|Safari/g)?.at(-1)
  const browserName = navigator.userAgent.includes('Edg/') ? 'Edge' : navigator.userAgent.includes('Chrome/') ? 'Chrome' : browser || 'Browser'
  const context = [role, page, exhibitionName, browserName].filter(Boolean).join(' · ')
  const [includeContext,setIncludeContext]=useState(true)
  const contextLine=includeContext ? '\n\n'+context : ''
  const ticketDraft = useDraft('ticket.'+user?.uid+'.'+workspaceId, {category:'Technical' as SupportTicketCategory,priority:'Normal' as SupportTicketPriority,subject:'',description:''})
  const [savedCategory, setCategory] = ticketDraft.field('category');
  const category = SUPPORT_TICKET_CATEGORIES.includes(savedCategory) ? savedCategory : 'Technical';
  const [priority, setPriority] = ticketDraft.field('priority');
  const [subject, setSubject] = ticketDraft.field('subject');
  const [description, setDescription] = ticketDraft.field('description');
  const trimmedDetails = description.trim();
  const subjectError = subject.trim().length < 3 ? 'Add a subject of at least 3 characters.' : undefined;
  const detailsError = trimmedDetails.length < 5
    ? 'Add at least 5 characters describing what you need.'
    : trimmedDetails.length + contextLine.length > 1000
      ? 'Shorten the details or uncheck the page information to fit 1,000 characters.'
      : undefined;
  const subjectHint = 'Use 3 to 140 characters.';
  const detailsHint = `Tell us which ${getTenantProfile().name} feature you used and what happened. Details and page information must fit within 1,000 characters.`;
  const [attachments, setAttachments] = useState<SupportAttachment[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [showFieldErrors, setShowFieldErrors] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const backToTickets = React.useRef<HTMLButtonElement>(null);
  const [selectedTicketId, setSelectedTicketId] = useState<string>(initialTicketId ?? '');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const ticketCount = loading || loadError ? '' : ` (${formatNumber(tickets.length)})`;

  const loadTickets = async () => {
    if (!user) return;
    setLoading(true);
    setLoadError(null);
    try {
      const list = await listMySupportTickets(user.uid);
      setTickets(list.filter(ticket => ticket.requesterUid === user.uid));
    } catch (err) {
      const message = getErrorMessage(err);
      setLoadError(message);
      notify.error(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!user) {
      setTickets([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    return subscribeMySupportTickets({
      requesterUid: user.uid,
      onData: (rows) => {
        setTickets(rows);
        setLoading(false);
        setLoadError(null);
      },
      onError: (err) => {
        const message = getErrorMessage(err);
        setLoadError(message);
        setLoading(false);
      },
    });
  }, [user?.uid]);

  const sortedTickets = useMemo(
    () =>
      [...tickets].sort(
        (a, b) =>
          (supportTimeMillis(b.updatedAt) ?? supportTimeMillis(b.createdAt) ?? 0) -
          (supportTimeMillis(a.updatedAt) ?? supportTimeMillis(a.createdAt) ?? 0)
      ),
    [tickets]
  );

  const selectedTicket = useMemo(
    () => sortedTickets.find((ticket) => ticket.id === selectedTicketId) ?? null,
    [sortedTickets, selectedTicketId]
  );

  const filteredFaqs = useMemo(() => {
    const faqs = getSupportFaqs();
    const q = faqQuery.trim().toLowerCase();
    if (!q) return faqs;
    return faqs.filter(
      (f) =>
        f.question.toLowerCase().includes(q) ||
        f.answer.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q)
    );
  }, [faqQuery]);

  const openNewRequest = () => {
    setView('new');
    requestAnimationFrame(() => document.getElementById('sup-subj')?.focus());
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const invalidField = subjectError ? 'sup-subj' : detailsError ? 'sup-desc' : undefined;
    setShowFieldErrors(Boolean(invalidField));
    setFormError(null);
    if (invalidField) {
      requestAnimationFrame(() => document.getElementById(invalidField)?.focus());
      return;
    }

    setSubmitting(true);
    setSubmittedNotice(null);
    try {
      const ticketId = await createSupportTicket({
        requesterUid: user.uid,
        requesterName: organisationName || user.displayName || `${getTenantProfile().name} Customer`,
        requesterEmail: user.email || getTenantProfile().supportEmail,
        requesterRole: role,
        category,
        priority,
        subject: subject.trim(),
        description: description.trim()+contextLine,
        exhibitionName,
        workspaceId,
        attachments,
      });
      ticketDraft.clear()
      setAttachments([]);
      setSubmittedNotice(
        `Ticket ${ticketId} opened. A receipt was written to the in-app notification log — no external email is sent.`
      );
      setSelectedTicketId(ticketId);
      setView('tickets');
      await loadTickets();
    } catch (err) {
      const message = getErrorMessage(err);
      setFormError(message);
      notify.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SurfaceCard className="space-y-4 border border-foreground/15">
      <CardHeader
        title={`${getTenantProfile().name} Help Centre & Customer Support`}
        subtitle={`We support ${getTenantProfile().name} accounts, billing and software. For stand construction, equipment, deliveries or venue issues, contact your organiser or supplier.`}
        action={
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        }
      />

      <SegmentedTabs<SupportView>
        options={[
          { value: 'care', label: 'Customer Care' },
          { value: 'faq', label: 'Help articles' },
          { value: 'new', label: 'Contact support' },
          { value: 'tickets', label: `My tickets${ticketCount}` },
        ]}
        value={view}
        onChange={setView}
        ariaLabel="Support sections"
        className="w-full flex-wrap"
      />

      {view === 'care' && <React.Suspense fallback={<p role="status">Loading Customer Care…</p>}>
        <CustomerDesk context={{page,workspaceId,exhibitionName,eventId}}/>
      </React.Suspense>}
      {view === 'faq' && (
        <div className="space-y-2">
          <div className="relative">
            <Search className="w-4 h-4 text-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <Input
              value={faqQuery}
              onChange={(e) => setFaqQuery(e.target.value)}
              placeholder="Search help articles (e.g. login, QR codes, exports)…"
              aria-label="Search help centre"
              className="w-full min-h-11 pl-8 pr-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          {filteredFaqs.length === 0 ? (
            <EmptyState
              icon={<BookOpen className="w-6 h-6" />}
              title="No matching help articles"
              description="Try a shorter search, or contact the support desk and we will answer directly."
              action={
                <Button size="sm" variant="secondary" onClick={openNewRequest}>
                  Contact support
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-2 max-h-[420px] overflow-y-auto pr-1">
              {filteredFaqs.map((faq) => (
                <MovingRow as="div" key={faq.id}>
                  <div
                    className="p-4 rounded-lg bg-background border border-border/70 space-y-2"
                  >
                    <div className="text-sm font-medium text-brand">{faq.category}</div>
                    <div className="text-sm font-semibold text-foreground">{faq.question}</div>
                    <p className="text-sm text-muted-foreground leading-relaxed">{faq.answer}</p>
                  </div>
                </MovingRow>
              ))}
            </div>
          )}
        </div>
      )}

      {view === 'new' && (
        <form data-reveal="" onSubmit={handleSubmit} noValidate className="space-y-2">
          {ticketDraft.notice()}
          {attachments.length>0 && <p className="text-sm">Reattach files after a reload. Only text is saved.</p>}
          {submittedNotice && (
            <div
              role="status"
              className="rounded-lg border border-success-soft bg-success-soft px-4 py-2 text-sm text-success"
            >
              {submittedNotice}
            </div>
          )}

          <div className="grid grid-cols-1 gap-2">
            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-1" htmlFor="sup-cat">
                Category
              </label>
              <select
                id="sup-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as SupportTicketCategory)}
                className="w-full min-h-11 px-3 rounded-lg border border-border bg-card text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer"
              >
                {SUPPORT_TICKET_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c === 'Billing' ? `${getTenantProfile().name} billing` : c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-1" htmlFor="sup-prio">
                Priority
              </label>
              <select
                id="sup-prio"
                value={priority}
                onChange={(e) => setPriority(e.target.value as SupportTicketPriority)}
                className="w-full min-h-11 px-3 rounded-lg border border-border bg-card text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-150 cursor-pointer"
              >
                <option value="Normal">Normal</option>
                <option value="Urgent">Urgent (Live exhibition issue)</option>
              </select>
            </div>
          </div>

          <Field id="sup-subj" label="Subject" required hint={subjectHint} error={showFieldErrors ? subjectError : undefined}>
            <Input
              id="sup-subj"
              required
              minLength={3}
              maxLength={140}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="For example, my lead export won’t download"
              {...fieldControlProps('sup-subj', { hint: subjectHint, error: showFieldErrors ? subjectError : undefined })}
              className="w-full min-h-11 px-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </Field>

          <Field id="sup-desc" label="Details" required hint={detailsHint} error={showFieldErrors ? detailsError : undefined}>
            <Textarea
              id="sup-desc"
              required
              minLength={5}
              rows={4}
              maxLength={1000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={`What did you expect to happen in ${getTenantProfile().name}? Include any error message.`}
              {...fieldControlProps('sup-desc', { hint: detailsHint, error: showFieldErrors ? detailsError : undefined })}
              className="w-full p-4 rounded-lg border border-border bg-background text-sm focus:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </Field>

          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" checked={includeContext} onChange={event=>setIncludeContext(event.target.checked)} />
            <span>Include page information<span className="block break-words text-muted-foreground">{context}</span></span>
          </label>

          <SupportAttachmentPicker
            id="sup-attachments"
            value={attachments}
            onChange={setAttachments}
            disabled={submitting}
          />

          {formError && (
            <p role="alert" className="text-sm font-medium text-danger">
              {formError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-sm text-subtle">
              Routed automatically to the specialist team · receipts are logged in-app.
            </span>
            <Button type="submit" variant="primary" size="sm" loading={submitting}>
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              {submitting ? 'Submitting…' : 'Submit request'}
            </Button>
          </div>
        </form>
      )}

      {view === 'tickets' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="text-sm font-semibold text-foreground">
              Your support tickets{ticketCount}
            </div>
            {(loading || loadError || sortedTickets.length > 0) && (
              <Button size="sm" variant="secondary" onClick={openNewRequest}>
                <MessageSquarePlus className="w-3.5 h-3.5" aria-hidden="true" />
                New request
              </Button>
            )}
          </div>

          {loading ? (
            <LoadingState label="Loading ticket history…" />
          ) : loadError ? (
            <ErrorState
              title="Ticket history could not load"
              description={loadError}
              onRetry={() => {
                void loadTickets();
              }}
            />
          ) : sortedTickets.length === 0 ? (
            <EmptyState
              icon={<HelpCircle className="w-6 h-6" />}
              title="No support requests yet"
              description={`Open a request and the conversation will appear here with replies from the ${getTenantProfile().name} team.`}
              action={
                <Button size="sm" variant="secondary" onClick={openNewRequest}>
                  Contact support
                </Button>
              }
            />
          ) : selectedTicket ? (
            <div className="space-y-2">
              <UiButton variant="plain" size="custom"
                type="button"
                ref={backToTickets}
                onClick={() => {
                  setSelectedTicketId('');
                  requestAnimationFrame(() => document.getElementById('support-ticket-' + selectedTicket.id)?.focus());
                }}
                className="inline-flex min-h-11 items-center rounded-md text-sm font-medium text-brand hover:underline focus-visible:outline-2 focus-visible:outline-ring cursor-pointer"
              >
                ← All tickets
              </UiButton>

              <div className="kapt-panel p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-mono text-sm text-subtle">{selectedTicket.id}</div>
                  <div className="flex flex-wrap items-center gap-2">
                    {selectedTicket.priority === 'Urgent' && (
                      <SemanticStatus tone="danger" label="Urgent" />
                    )}
                    <SemanticStatus
                      tone={
                        selectedTicket.status === 'Resolved'
                          ? 'success'
                          : selectedTicket.status === 'In progress'
                          ? 'info'
                          : 'warning'
                      }
                      label={selectedTicket.status}
                    />
                  </div>
                </div>
                <div className="text-sm font-semibold text-foreground">{selectedTicket.subject}</div>
                <div className="text-sm text-muted-foreground">
                  {selectedTicket.category} · {selectedTicket.assignedTeam || 'Support Desk'} ·{' '}
                  {selectedTicket.exhibitionName || 'Platform'}
                </div>
                <div className="text-sm text-subtle">
                  Opened {formatRelative(supportTimeMillis(selectedTicket.createdAt) ?? Date.now())}
                </div>
                <SupportSlaBadge ticket={selectedTicket} />
              </div>

              <div className="max-h-[320px] overflow-y-auto pr-1">
                <SupportThread ticket={selectedTicket} />
              </div>

              <div className="border-t border-secondary pt-4">
                <SupportComposer
                  ticket={selectedTicket}
                  authorRole="customer"
                  authorUid={user?.uid ?? 'unknown'}
                  authorName={organisationName || user?.displayName || `${getTenantProfile().name} Customer`}
                  onSent={loadTickets}
                />
              </div>
            </div>
          ) : (
            <div className="divide-y divide-secondary">
              {sortedTickets.map((ticket) => (
                <MovingRow as="UiButton" key={ticket.id}>
                  <UiButton variant="plain" size="custom"
                    type="button"
                    id={'support-ticket-' + ticket.id}
                    onClick={() => {
                      setSelectedTicketId(ticket.id);
                      requestAnimationFrame(() => backToTickets.current?.focus());
                    }}
                    className="w-full text-left py-4 px-2 -mx-2 rounded-lg transition-colors hover:bg-background focus-visible:outline-2 focus-visible:outline-ring cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-medium text-sm text-foreground truncate">
                          {ticket.subject}
                        </div>
                        <div className="text-sm text-muted-foreground mt-1">
                          {ticket.category} · {ticket.assignedTeam || 'Support Desk'}
                        </div>
                        <div className="mt-1">
                          <SupportSlaBadge ticket={ticket} />
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-2 shrink-0">
                        {ticket.priority === 'Urgent' && (
                          <SemanticStatus tone="danger" label="Urgent" />
                        )}
                        <SemanticStatus
                          tone={
                            ticket.status === 'Resolved'
                              ? 'success'
                              : ticket.status === 'In progress'
                              ? 'info'
                              : 'warning'
                          }
                          label={ticket.status}
                        />
                      </div>
                    </div>
                  </UiButton>
                </MovingRow>
              ))}
            </div>
          )}
        </div>
      )}
    </SurfaceCard>
  );
}
