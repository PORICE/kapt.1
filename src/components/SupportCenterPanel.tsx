import {useDraft} from './useDraft'
import { MovingRow } from '@/components/motion/MovingRow'
import { Button as UiButton } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { notify } from '../design-system/components/Feedback';
import { getErrorMessage } from '../utils/errors';
import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, HelpCircle, MessageSquarePlus, Search, Send } from 'lucide-react';
import { useAuth } from '../firebase/authContext';
import {
  createSupportTicket,
  listMySupportTickets,
  SUPPORT_FAQS,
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

type SupportView = 'faq' | 'new' | 'tickets';

export function SupportCenterPanel({
  role,
  organisationName,
  exhibitionName,
  workspaceId,
  onClose,
}: {
  role: 'organiser' | 'exhibitor' | 'partner';
  organisationName: string;
  exhibitionName?: string;
  workspaceId?: string;
  onClose: () => void;
}) {
  const { user } = useAuth();
  const [view, setView] = useState<SupportView>('faq');
  const [faqQuery, setFaqQuery] = useState('');
  const ticketDraft = useDraft('ticket.'+user?.uid+'.'+workspaceId, {category:'Technical' as SupportTicketCategory,priority:'Normal' as SupportTicketPriority,subject:'',description:''})
  const [category, setCategory] = ticketDraft.field('category');
  const [priority, setPriority] = ticketDraft.field('priority');
  const [subject, setSubject] = ticketDraft.field('subject');
  const [description, setDescription] = ticketDraft.field('description');
  const [attachments, setAttachments] = useState<SupportAttachment[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [selectedTicketId, setSelectedTicketId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadTickets = async () => {
    if (!user) return;
    setLoading(true);
    setLoadError(null);
    try {
      const list = await listMySupportTickets(user.uid);
      setTickets(list);
    } catch (err) {
      const message = getErrorMessage(err);
      setLoadError(message);
      notify.error(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadTickets();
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
    const q = faqQuery.trim().toLowerCase();
    if (!q) return SUPPORT_FAQS;
    return SUPPORT_FAQS.filter(
      (f) =>
        f.question.toLowerCase().includes(q) ||
        f.answer.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q)
    );
  }, [faqQuery]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    if (subject.trim().length < 3) {
      setFormError('Add a subject of at least 3 characters.');
      return;
    }
    if (description.trim().length < 5) {
      setFormError('Add at least 5 characters describing what you need.');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    setSubmittedNotice(null);
    try {
      const ticketId = await createSupportTicket({
        requesterUid: user.uid,
        requesterName: organisationName || user.displayName || 'KAPT Customer',
        requesterEmail: user.email || 'support@kapt.com',
        requesterRole: role,
        category,
        priority,
        subject: subject.trim(),
        description: description.trim(),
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
    <SurfaceCard className="space-y-5 border border-[#111315]/15">
      <CardHeader
        title="KAPT Help Centre & Customer Support"
        subtitle="Search operational FAQs, open a request, and follow the conversation with the KAPT operations desk."
        action={
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        }
      />

      <SegmentedTabs<SupportView>
        options={[
          { value: 'faq', label: 'Help articles' },
          { value: 'new', label: 'Contact support' },
          { value: 'tickets', label: `My tickets (${formatNumber(tickets.length)})` },
        ]}
        value={view}
        onChange={setView}
        ariaLabel="Support sections"
        className="w-full flex-wrap"
      />

      {view === 'faq' && (
        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#5B6270] absolute left-3 top-2.5" aria-hidden="true" />
            <Input
              value={faqQuery}
              onChange={(e) => setFaqQuery(e.target.value)}
              placeholder="Search help articles (e.g. ZIP export, 80/20 billing, QR, rentals)…"
              aria-label="Search help centre"
              className="w-full h-9 pl-9 pr-3 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
            />
          </div>

          {filteredFaqs.length === 0 ? (
            <EmptyState
              icon={<BookOpen className="w-6 h-6" />}
              title="No matching help articles"
              description="Try a shorter search, or contact the support desk and we will answer directly."
              action={
                <Button size="sm" variant="secondary" onClick={() => setView('new')}>
                  Contact support
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-2.5 max-h-[420px] overflow-y-auto pr-1">
              {filteredFaqs.map((faq) => (
                <MovingRow as="div" key={faq.id}>
                  <div
                    className="p-3 rounded-[12px] bg-[#F6F7F9] border border-[#E5E7EB]/70 space-y-1"
                  >
                    <div className="text-[12px] font-medium text-[#2563EB]">{faq.category}</div>
                    <div className="text-[12px] font-semibold text-[#111315]">{faq.question}</div>
                    <p className="text-[13px] text-[#525866] leading-relaxed">{faq.answer}</p>
                  </div>
                </MovingRow>
              ))}
            </div>
          )}
        </div>
      )}

      {view === 'new' && (
        <form onSubmit={handleSubmit} noValidate className="space-y-3">
          {ticketDraft.notice()}
          {attachments.length>0 && <p className="text-xs">Reattach files after a reload. Only text is saved.</p>}
          {submittedNotice && (
            <div
              role="status"
              className="rounded-[10px] border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2 text-[12px] text-[#15803D]"
            >
              {submittedNotice}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[13px] font-medium text-[#525866] mb-1" htmlFor="sup-cat">
                Category
              </label>
              <select
                id="sup-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as SupportTicketCategory)}
                className="w-full h-9 px-3 rounded-[10px] border border-[#E5E7EB] bg-white text-[13px]"
              >
                {SUPPORT_TICKET_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#525866] mb-1" htmlFor="sup-prio">
                Priority
              </label>
              <select
                id="sup-prio"
                value={priority}
                onChange={(e) => setPriority(e.target.value as SupportTicketPriority)}
                className="w-full h-9 px-3 rounded-[10px] border border-[#E5E7EB] bg-white text-[13px]"
              >
                <option value="Normal">Normal</option>
                <option value="Urgent">Urgent (Live exhibition issue)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[13px] font-medium text-[#525866] mb-1" htmlFor="sup-subj">
              Subject
            </label>
            <Input
              id="sup-subj"
              maxLength={140}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Brief summary of the assistance needed"
              aria-invalid={formError ? true : undefined}
              className="w-full h-9 px-3 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
            />
          </div>

          <div>
            <label className="block text-[13px] font-medium text-[#525866] mb-1" htmlFor="sup-desc">
              Details
            </label>
            <Textarea
              id="sup-desc"
              rows={4}
              maxLength={1000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Include stand number, invoice reference, or rental order number if applicable…"
              aria-invalid={formError ? true : undefined}
              className="w-full p-3 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
            />
          </div>

          <SupportAttachmentPicker
            id="sup-attachments"
            value={attachments}
            onChange={setAttachments}
            disabled={submitting}
          />

          {formError && (
            <p role="alert" className="text-[13px] font-medium text-[#DC2626]">
              {formError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-[12px] text-[#5B6270]">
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
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-[13px] font-semibold text-[#111315]">
              Your support tickets ({formatNumber(tickets.length)})
            </div>
            <Button size="sm" variant="secondary" onClick={() => setView('new')}>
              <MessageSquarePlus className="w-3.5 h-3.5" aria-hidden="true" />
              New request
            </Button>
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
              description="Open a request and the conversation will appear here with replies from the KAPT team."
              action={
                <Button size="sm" variant="secondary" onClick={() => setView('new')}>
                  Contact support
                </Button>
              }
            />
          ) : selectedTicket ? (
            <div className="space-y-3">
              <UiButton variant="plain" size="custom"
                type="button"
                onClick={() => setSelectedTicketId('')}
                className="text-[12px] font-medium text-[#1D4ED8] hover:underline cursor-pointer"
              >
                ← All tickets
              </UiButton>

              <div className="rounded-[12px] border border-[#E5E7EB] bg-[#F6F7F9] p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-mono text-[12px] text-[#5B6270]">{selectedTicket.id}</div>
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
                <div className="text-[14px] font-semibold text-[#111315]">{selectedTicket.subject}</div>
                <div className="text-[12px] text-[#525866]">
                  {selectedTicket.category} · {selectedTicket.assignedTeam || 'Support Desk'} ·{' '}
                  {selectedTicket.exhibitionName || 'Platform'}
                </div>
                <div className="text-[12px] text-[#5B6270]">
                  Opened {formatRelative(supportTimeMillis(selectedTicket.createdAt) ?? Date.now())}
                </div>
                <SupportSlaBadge ticket={selectedTicket} />
              </div>

              <div className="max-h-[320px] overflow-y-auto pr-1">
                <SupportThread ticket={selectedTicket} />
              </div>

              <div className="border-t border-[#F2F4F7] pt-3">
                <SupportComposer
                  ticket={selectedTicket}
                  authorRole="customer"
                  authorUid={user?.uid ?? 'unknown'}
                  authorName={organisationName || user?.displayName || 'KAPT Customer'}
                  onSent={loadTickets}
                />
              </div>
            </div>
          ) : (
            <div className="divide-y divide-[#F2F4F7]">
              {sortedTickets.map((ticket) => (
                <MovingRow as="UiButton" key={ticket.id}>
                  <UiButton variant="plain" size="custom"
                    type="button"
                    onClick={() => {
                      setSelectedTicketId(ticket.id);
                    }}
                    className="w-full text-left py-3.5 px-2 -mx-2 rounded-[10px] transition-colors hover:bg-[#F6F7F9] cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-medium text-[13px] text-[#111315] truncate">
                          {ticket.subject}
                        </div>
                        <div className="text-[12px] text-[#525866] mt-0.5">
                          {ticket.category} · {ticket.assignedTeam || 'Support Desk'}
                        </div>
                        <div className="mt-1">
                          <SupportSlaBadge ticket={ticket} />
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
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
