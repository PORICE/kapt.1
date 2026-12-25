export type LeadFollowUpEmailTemplateId =
  | 'thank-you'
  | 'pricing-quote'
  | 'book-demo'
  | 'tech-spec'
  | 'partnership';

export interface LeadFollowUpEmailContext {
  fullName?: string;
  company?: string;
  jobTitle?: string;
  interestCategory?: string;
  rating?: string;
  priorityTag?: string;
  tags?: string[];
  followUpDateLabel?: string;
  exhibitionName: string;
  standNumber?: string;
  exhibitorCompany: string;
  senderName: string;
}

export interface LeadFollowUpEmailTemplate {
  id: LeadFollowUpEmailTemplateId;
  label: string;
  summary: string;
  build: (ctx: LeadFollowUpEmailContext) => { subject: string; body: string };
}

function getFirstName(fullName?: string): string {
  const clean = (fullName ?? '').trim();
  if (!clean) return 'there';
  return clean.split(/\s+/)[0] || 'there';
}

function formatStandRef(exhibitionName: string, standNumber?: string): string {
  const stand = (standNumber ?? '').trim();
  return stand ? `Stand ${stand} at ${exhibitionName}` : exhibitionName;
}

function formatInterestPhrase(interestCategory?: string, tags?: string[]): string {
  const interest = (interestCategory ?? '').trim();
  const cleanTags = (tags ?? []).map((t) => t.trim()).filter(Boolean);
  if (interest && cleanTags.length > 0) {
    return `${interest} (${cleanTags.slice(0, 3).join(', ')})`;
  }
  if (interest) return interest;
  if (cleanTags.length > 0) return cleanTags.slice(0, 3).join(', ');
  return 'our solutions';
}

function formatCompanyRef(company?: string): string {
  const clean = (company ?? '').trim();
  return clean || 'your team';
}

function formatFollowUpLine(followUpDateLabel?: string): string {
  const clean = (followUpDateLabel ?? '').trim();
  return clean ? `I have noted ${clean} as a good time to follow up, though feel free to reply earlier if helpful.` : 'Let me know what timing works best for you this week.';
}

export const LEAD_FOLLOW_UP_EMAIL_TEMPLATES: readonly LeadFollowUpEmailTemplate[] = [
  {
    id: 'thank-you',
    label: 'Thank you for visiting',
    summary: 'Warm post-scan note recapping the booth chat',
    build: (ctx) => {
      const firstName = getFirstName(ctx.fullName);
      const standRef = formatStandRef(ctx.exhibitionName, ctx.standNumber);
      const interest = formatInterestPhrase(ctx.interestCategory, ctx.tags);
      const companyRef = formatCompanyRef(ctx.company);
      return {
        subject: `Great meeting you at ${ctx.exhibitionName} — ${ctx.exhibitorCompany}`,
        body: [
          `Hi ${firstName},`,
          '',
          `Thank you for stopping by ${standRef} today. It was a pleasure speaking with you about ${interest} and learning more about ${companyRef}.`,
          '',
          `${formatFollowUpLine(ctx.followUpDateLabel)}`,
          '',
          'In the meantime, please reply with any questions or colleagues you would like looped in.',
          '',
          'Best regards,',
          ctx.senderName,
          ctx.exhibitorCompany,
        ].join('\n'),
      };
    },
  },
  {
    id: 'pricing-quote',
    label: 'Pricing & quote',
    summary: 'Tailored pricing and proposal follow-up',
    build: (ctx) => {
      const firstName = getFirstName(ctx.fullName);
      const standRef = formatStandRef(ctx.exhibitionName, ctx.standNumber);
      const interest = formatInterestPhrase(ctx.interestCategory, ctx.tags);
      const companyRef = formatCompanyRef(ctx.company);
      return {
        subject: `Pricing & quote follow-up — ${ctx.exhibitorCompany}`,
        body: [
          `Hi ${firstName},`,
          '',
          `Following up on our conversation at ${standRef}, I am putting together tailored pricing options for ${companyRef} covering ${interest}.`,
          '',
          'To make sure our quote matches your requirements, could you confirm:',
          '- Expected volume or scope',
          '- Target delivery or launch window',
          '- Any preferred billing currency or specs',
          '',
          `${formatFollowUpLine(ctx.followUpDateLabel)}`,
          '',
          'Best regards,',
          ctx.senderName,
          ctx.exhibitorCompany,
        ].join('\n'),
      };
    },
  },
  {
    id: 'book-demo',
    label: 'Book a demo',
    summary: 'Invite visitor to a 20-minute product walkthrough',
    build: (ctx) => {
      const firstName = getFirstName(ctx.fullName);
      const standRef = formatStandRef(ctx.exhibitionName, ctx.standNumber);
      const interest = formatInterestPhrase(ctx.interestCategory, ctx.tags);
      const companyRef = formatCompanyRef(ctx.company);
      return {
        subject: `Quick demo follow-up for ${companyRef} — ${ctx.exhibitorCompany}`,
        body: [
          `Hi ${firstName},`,
          '',
          `It was great connecting at ${standRef}. I would love to schedule a focused 20-minute walkthrough showing how ${ctx.exhibitorCompany} supports ${interest} for ${companyRef}.`,
          '',
          `${formatFollowUpLine(ctx.followUpDateLabel)}`,
          '',
          'Simply reply with a couple of time slots that suit your calendar and I will send the invite.',
          '',
          'Best regards,',
          ctx.senderName,
          ctx.exhibitorCompany,
        ].join('\n'),
      };
    },
  },
  {
    id: 'tech-spec',
    label: 'Spec sheet & brochure',
    summary: 'Share product specs, documentation, or samples',
    build: (ctx) => {
      const firstName = getFirstName(ctx.fullName);
      const standRef = formatStandRef(ctx.exhibitionName, ctx.standNumber);
      const interest = formatInterestPhrase(ctx.interestCategory, ctx.tags);
      return {
        subject: `Requested brochure & technical specs — ${ctx.exhibitorCompany}`,
        body: [
          `Hi ${firstName},`,
          '',
          `Thanks again for visiting ${standRef}. As discussed, here is the overview for ${interest} from ${ctx.exhibitorCompany}.`,
          '',
          'I have attached our latest product brochure and technical specifications. Let me know if you need compliance sheets, CAD files, or physical samples for your evaluation.',
          '',
          `${formatFollowUpLine(ctx.followUpDateLabel)}`,
          '',
          'Best regards,',
          ctx.senderName,
          ctx.exhibitorCompany,
        ].join('\n'),
      };
    },
  },
  {
    id: 'partnership',
    label: 'Partnership intro',
    summary: 'Executive outreach for VIP, enterprise, or partner leads',
    build: (ctx) => {
      const firstName = getFirstName(ctx.fullName);
      const standRef = formatStandRef(ctx.exhibitionName, ctx.standNumber);
      const companyRef = formatCompanyRef(ctx.company);
      const interest = formatInterestPhrase(ctx.interestCategory, ctx.tags);
      return {
        subject: `Partnership conversation — ${companyRef} x ${ctx.exhibitorCompany}`,
        body: [
          `Hi ${firstName},`,
          '',
          `Thank you for taking time to meet us at ${standRef}. Given your focus at ${companyRef} on ${interest}, I believe there is strong potential for a strategic partnership.`,
          '',
          `${formatFollowUpLine(ctx.followUpDateLabel)}`,
          '',
          'I would welcome the chance to set up a brief introductory call with our leadership team whenever convenient.',
          '',
          'Warm regards,',
          ctx.senderName,
          ctx.exhibitorCompany,
        ].join('\n'),
      };
    },
  },
];

export function getLeadEmailTemplate(
  id: LeadFollowUpEmailTemplateId
): LeadFollowUpEmailTemplate {
  return (
    LEAD_FOLLOW_UP_EMAIL_TEMPLATES.find((t) => t.id === id) ??
    LEAD_FOLLOW_UP_EMAIL_TEMPLATES[0]
  );
}

export function renderLeadEmailTemplate(
  id: LeadFollowUpEmailTemplateId,
  ctx: LeadFollowUpEmailContext
): { subject: string; body: string } {
  return getLeadEmailTemplate(id).build(ctx);
}

export function buildMailtoHref(
  email: string,
  subject: string,
  body: string
): string {
  const clean = email.trim();
  const params = new URLSearchParams();
  if (subject.trim()) params.set('subject', subject.trim());
  if (body.trim()) params.set('body', body.trim());
  const query = params.toString().replace(/\+/g, '%20');
  return `mailto:${encodeURIComponent(clean)}${query ? `?${query}` : ''}`;
}
