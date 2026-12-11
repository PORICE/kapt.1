import { notify } from '../design-system/components/Feedback';
import { getErrorMessage } from '../utils/errors';
import React, { useEffect, useMemo, useState } from 'react';
import { HelpCircle, Search, Send, X } from 'lucide-react';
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
  SemanticStatus,
  SurfaceCard,
} from '../design-system/components/Primitives';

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
  const [faqQuery, setFaqQuery] = useState('');
  const [category, setCategory] = useState<SupportTicketCategory>('Technical');
  const [priority, setPriority] = useState<SupportTicketPriority>('Normal');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);

  const loadTickets = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const list = await listMySupportTickets(user.uid);
      setTickets(list);
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTickets();
  }, [user?.uid]);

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
    if (!user || subject.trim().length < 3 || description.trim().length < 5) return;
    setSubmitting(true);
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
      });
      setSubject('');
      setDescription('');
      setSubmittedNotice(`Ticket ${ticketId} opened. Confirmation sent via hello@kapt.com.`);
      await loadTickets();
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SurfaceCard className="space-y-6 border border-[#111315]/15">
      <CardHeader
        title="KAPT Help Centre & Customer Support"
        subtitle="Search operational FAQs or submit a support request directly to the KAPT operations desk."
        action={
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="w-4 h-4" />
            Close
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Searchable FAQ + Ticket Form */}
        <div className="lg:col-span-7 space-y-5">
          <div className="space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-2.5" />
              <input
                value={faqQuery}
                onChange={(e) => setFaqQuery(e.target.value)}
                placeholder="Search help articles (e.g. ZIP export, 80/20 billing, QR, rentals)..."
                aria-label="Search help centre"
                className="w-full h-9 pl-9 pr-3 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[210px] overflow-y-auto pr-1">
              {filteredFaqs.map((faq) => (
                <div
                  key={faq.id}
                  className="p-3 rounded-[12px] bg-[#F6F7F9] border border-[#E5E7EB]/70 space-y-1"
                >
                  <div className="text-[12px] font-medium text-[#2563EB]">{faq.category}</div>
                  <div className="text-[12px] font-semibold text-[#111315]">{faq.question}</div>
                  <p className="text-[12px] text-[#525866] leading-relaxed">{faq.answer}</p>
                </div>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="pt-4 border-t border-[#F2F4F7] space-y-3">
            <div className="text-[13px] font-semibold text-[#111315]">
              Submit an operational support ticket
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-medium text-[#525866] mb-1" htmlFor="sup-cat">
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
                <label className="block text-[12px] font-medium text-[#525866] mb-1" htmlFor="sup-prio">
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
              <label className="block text-[12px] font-medium text-[#525866] mb-1" htmlFor="sup-subj">
                Subject
              </label>
              <input
                id="sup-subj"
                required
                minLength={3}
                maxLength={140}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Brief summary of the assistance needed"
                className="w-full h-9 px-3 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
              />
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[#525866] mb-1" htmlFor="sup-desc">
                Details
              </label>
              <textarea
                id="sup-desc"
                rows={3}
                required
                minLength={5}
                maxLength={1000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Include stand number, invoice reference, or rental order number if applicable..."
                className="w-full p-3 rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] text-[13px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              {submittedNotice ? (
                <span className="text-[12px] font-medium text-[#15803D]">{submittedNotice}</span>
              ) : (
                <span className="text-[12px] text-[#6B7280]">
                  Routed automatically by category · hello@kapt.com
                </span>
              )}
              <Button type="submit" variant="primary" size="sm" disabled={submitting}>
                <Send className="w-3.5 h-3.5" />
                {submitting ? 'Submitting...' : 'Submit request'}
              </Button>
            </div>
          </form>
        </div>

        {/* Right: My Support Tickets */}
        <div className="lg:col-span-5 space-y-3 border-t lg:border-t-0 lg:border-l border-[#F2F4F7] pt-4 lg:pt-0 lg:pl-6">
          <div className="flex items-center justify-between">
            <div className="text-[13px] font-semibold text-[#111315]">
              Your support tickets ({tickets.length})
            </div>
            <HelpCircle className="w-4 h-4 text-[#6B7280]" />
          </div>

          {loading ? (
            <div className="py-8 text-[13px] text-[#6B7280]">Loading ticket history...</div>
          ) : tickets.length === 0 ? (
            <div className="py-8 text-[13px] text-[#525866]">
              No support requests submitted yet under this account.
            </div>
          ) : (
            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
              {tickets.map((t) => (
                <div
                  key={t.id}
                  className="p-3.5 rounded-[12px] border border-[#E5E7EB] bg-white space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[12px] text-[#6B7280]">{t.id}</span>
                    <div className="flex items-center gap-1.5">
                      {t.priority === 'Urgent' && <SemanticStatus tone="danger" label="Urgent" />}
                      <SemanticStatus
                        tone={
                          t.status === 'Resolved'
                            ? 'success'
                            : t.status === 'In progress'
                            ? 'info'
                            : 'warning'
                        }
                        label={t.status}
                      />
                    </div>
                  </div>
                  <div className="text-[13px] font-semibold text-[#111315]">{t.subject}</div>
                  <div className="text-[12px] text-[#525866]">
                    {t.category} · {t.assignedTeam || 'Support Desk'}
                  </div>
                  {t.resolutionNotes && (
                    <div className="mt-1.5 p-2 rounded-[8px] bg-[#F6F7F9] text-[12px] text-[#111315]">
                      <span className="font-medium">Update: </span>
                      {t.resolutionNotes}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </SurfaceCard>
  );
}




