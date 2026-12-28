/**
 * Published legal documents.
 *
 * These are the authoritative copies of the KAPT Terms of Service and
 * Privacy Policy that users read and accept. They are versioned with a
 * date-based version string (`YYYY-MM-DD`) so that:
 *
 * - the version a user accepted can be recorded and shown to them later,
 * - Firestore rules can compare the version a client submits against the
 *   currently published version (server-side verification), and
 * - publishing a new version is a deliberate, auditable act.
 *
 * Copy rules for this file:
 * - Do not invent registration details, entity names, addresses, or contact
 *   addresses. Where the contracting entity matters, the copy says it is
 *   identified on the invoice or order confirmation.
 * - Do not promise external email delivery. In-app channels are the only
 *   support route the product actually provides.
 */

export type LegalDocumentId = 'terms' | 'privacy';

export interface LegalSection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
}

export interface LegalDocument {
  id: LegalDocumentId;
  title: string;
  /** Date-based version. Published to Firestore and recorded on acceptance. */
  version: string;
  /** ISO date (YYYY-MM-DD) from which this version applies. */
  effectiveDate: string;
  /** One-line description shown above the full copy. */
  summary: string;
  sections: LegalSection[];
}

export const LEGAL_VERSION = '2026-12-13';
export const LEGAL_EFFECTIVE_DATE = '2026-12-13';

export const TERMS_DOCUMENT: LegalDocument = {
  id: 'terms',
  title: 'Terms of Service',
  version: LEGAL_VERSION,
  effectiveDate: LEGAL_EFFECTIVE_DATE,
  summary:
    'These terms govern your use of the KAPT platform: your workspace, the commercial features KAPT enables, and how orders placed through KAPT are handled.',
  sections: [
    {
      heading: '1. Who we are and what KAPT provides',
      paragraphs: [
        'KAPT is an exhibition platform. It lets organisers publish and manage exhibitions, exhibitors prepare stands and book meetings, and service providers quote for exhibition work. KAPT operates the software.',
        'The contracts for exhibition space, stand construction, rentals, exclusives, and services are between the parties named on each order. KAPT is the platform operator and, where KAPT itself supplies a paid service, a party to that order.',
        'The KAPT entity with which you contract is identified on your invoice or order confirmation. Where an order confirmation and these terms conflict, the order confirmation governs that order.',
      ],
    },
    {
      heading: '2. Your account and eligibility',
      bullets: [
        'You must be at least 18 years old and able to enter a binding contract.',
        'You must give accurate information about yourself and your organisation and keep it current.',
        'You are responsible for everything done under your account. Keep credentials secure, use named accounts, and tell us promptly if you suspect unauthorised access.',
        'You must not share one account between organisations, and you may only submit information you are authorised to submit.',
      ],
      paragraphs: [
        'KAPT verifies organisations before enabling commercial features. Verification is a KAPT decision based on the checks we perform; it is not a guarantee of quality, creditworthiness, or future performance.',
      ],
    },
    {
      heading: '3. Role-specific commercial terms',
      bullets: [
        'Organiser: organisers publish exhibitions, invite exhibitors, and receive 20% of licence revenue unless a different share is confirmed in writing. Organiser listings must describe the event accurately. KAPT may withhold publication while details are incomplete or under review.',
        'Exhibitor: an exhibitor workspace costs USD 100 per exhibition unless the activation screen or invoice states otherwise. That fee covers the workspace tools listed on the activation screen. It is not a stand booking, and it does not include rentals, stand construction, services, or exclusives, which are ordered and priced separately.',
        'Partner: service providers list their services at no charge. KAPT earns a 10% commission on stand contracts confirmed through the marketplace. The commission is deducted from the amount invoiced to the exhibitor and is shown on the quotation before it is accepted.',
        'Stand bookings, stand builds, rentals, exclusives, and service orders are separate contracts. Their price, delivery, cancellation, and liability terms are shown on the order screen and in the invoice, and apply instead of these terms for that order.',
      ],
    },
    {
      heading: '4. Fees, invoices, and payment',
      bullets: [
        'Fees shown in the app are exclusive of taxes unless stated otherwise. Taxes, where applicable, are added to the invoice.',
        'Payment instructions appear on the invoice. KAPT may suspend commercial features while an invoice is overdue, after notice to the account holder.',
        'Where a payment is authorised but not yet settled, the app shows the status honestly: an invoice marked issued or partially paid is never shown as paid.',
        'Refunds and credits follow the cancellation terms shown on the relevant order. Where those terms are silent, refunds are applied pro rata to the unused period.',
      ],
    },
    {
      heading: '5. Content you submit',
      paragraphs: [
        'You keep ownership of the content you upload. You grant KAPT a non-exclusive, worldwide licence to host, process, display, and derive operational metrics from that content for the purpose of running the platform and the services you asked for.',
        'You confirm that you have the rights to everything you upload, and that it does not infringe another person’s rights, break the law, or breach a third-party agreement.',
        'You are responsible for keeping your workspace accurate. KAPT may remove content that is unlawful, misleading, infringes rights, or is unrelated to the platform.',
      ],
    },
    {
      heading: '6. Verification and review',
      bullets: [
        'KAPT reviews organisations before commercial features are enabled and may re-review at any time.',
        'A verified badge means KAPT completed a check. It is not an endorsement, a quality guarantee, or a credit reference.',
        'Where you ask KAPT to share your details with an exhibitor or organiser, that party receives the details shown at the time of sharing.',
      ],
    },
    {
      heading: '7. Prohibited conduct',
      bullets: [
        'Do not post unlawful, fraudulent, infringing, misleading, or harmful content.',
        'Do not attempt to access accounts, data, or systems you are not authorised to use, including through scraping, automation that degrades the service, or circumvention of rate limits.',
        'Do not misrepresent your organisation, your verification status, or your authority to act for someone else.',
        'Do not use the platform to send unsolicited bulk communications or unsolicited commercial messages.',
        'Do not upload malware or content that interferes with the service.',
        'Do not resell, sublicense, or attempt to extract the platform except as expressly permitted.',
      ],
    },
    {
      heading: '8. Intellectual property',
      bullets: [
        'The KAPT software, design system, brand, and documentation are owned by KAPT or its licensors. We grant you a limited, non-exclusive, non-transferable licence to use them for your own business purposes while your account is active.',
        'Feedback you send may be used to improve the platform without any obligation to you.',
      ],
    },
    {
      heading: '9. Confidentiality',
      paragraphs: [
        'Each party keeps the other party’s non-public business information confidential and uses it only to perform this agreement, for as long as it remains confidential.',
        'This obligation does not apply to information that is public, already known without restriction, independently developed, or required to be disclosed by law.',
      ],
    },
    {
      heading: '10. Third parties and marketplace transactions',
      paragraphs: [
        'KAPT introduces parties; it is not a party to the underlying trade. Contracts for space, builds, rentals, and services are between the organiser, exhibitor, and provider.',
        'KAPT is not responsible for the acts, omissions, quality, safety, or solvency of third parties, or for disputes between them, except where KAPT itself supplied the service that failed.',
      ],
    },
    {
      heading: '11. Suspension and termination',
      bullets: [
        'You may close your account at any time. Closing an account removes access but does not delete records we must keep for audit, legal, or financial reasons.',
        'We may suspend or terminate an account that breaches these terms, is fraudulent, has been inactive for a prolonged period, or where required by law. Where practical, we warn you first and give a reasonable opportunity to fix the issue.',
        'Provisions that by their nature should survive termination survive: fees owed, content licences, confidentiality, liability, and dispute terms.',
      ],
    },
    {
      heading: '12. Disclaimers',
      paragraphs: [
        'KAPT provides the platform as-is. To the extent permitted by law, we disclaim implied warranties of merchantability, fitness for a particular purpose, and non-infringement.',
        'We do not warrant that the platform will be uninterrupted or error-free, or that exhibition listings, leads, or reports are accurate. Verification, readiness scores, and analytics are informational.',
      ],
    },
    {
      heading: '13. Limitation of liability',
      bullets: [
        'To the maximum extent permitted by law, neither party is liable for indirect or consequential loss, or for loss of profit, revenue, goodwill, or data, even if advised that such loss was possible.',
        'Each party’s total liability under these terms is limited to the total fees paid by you to KAPT in the 12 months before the event giving rise to the claim.',
        'Nothing in these terms excludes liability that cannot lawfully be excluded, including liability for fraud, death or personal injury caused by negligence, or deliberate misconduct.',
      ],
    },
    {
      heading: '14. Indemnity',
      paragraphs: [
        'You agree to indemnify KAPT against claims, damages, and reasonable costs arising from your content, your breach of these terms, or your misrepresentation of your organisation, to the extent permitted by law.',
      ],
    },
    {
      heading: '15. Personal data',
      paragraphs: [
        'Our Privacy Policy explains what personal data we process, why we process it, who we share it with, and how long we keep it. It forms part of these terms.',
      ],
    },
    {
      heading: '16. Governing law and disputes',
      bullets: [
        'These terms are governed by the laws of the jurisdiction of the KAPT entity you contract with, as identified on your invoice or order confirmation.',
        'Before starting formal proceedings, both parties agree to try to resolve the dispute through the support channel in the app. Nothing in this clause prevents either party from seeking urgent injunctive relief.',
      ],
    },
    {
      heading: '17. Changes to these terms',
      bullets: [
        'We may update these terms. Material changes are announced in the app and take effect on the date shown.',
        'If you do not accept an updated version, you may close your account. Continued use after the effective date means you accept the updated version.',
        'The version and effective date are recorded with your account when you accept, and you can see them at any time in your workspace.',
      ],
    },
    {
      heading: '18. How to contact us',
      paragraphs: [
        'Use the Help & Support panel in your workspace to reach the KAPT team. Requests and our responses are recorded in the platform so there is a written record.',
        'Contractual notices should be sent through the same channel so they are evidenced.',
      ],
    },
  ],
};

export const PRIVACY_DOCUMENT: LegalDocument = {
  id: 'privacy',
  title: 'Privacy Policy',
  version: LEGAL_VERSION,
  effectiveDate: LEGAL_EFFECTIVE_DATE,
  summary:
    'This policy explains what personal data KAPT processes, why we process it, who we share it with, how long we keep it, and what you can ask us to do with it.',
  sections: [
    {
      heading: '1. Who we are and what this policy covers',
      paragraphs: [
        'This policy explains what personal data KAPT processes when you use the platform, why we process it, and what you can ask us to do with it.',
        'It applies to account holders, to visitors who book meetings, and to anyone whose details are shared with a party through the platform. The controller is the KAPT entity identified on your invoice or order confirmation.',
      ],
    },
    {
      heading: '2. Information we collect',
      bullets: [
        'Information you give us: name, organisation, role, country, phone number, website, service locations, and anything you enter in the workspace, including exhibition details, stand requirements, budgets, leads, quotations, appointments, invoices, and support messages.',
        'Information you choose to share with another party: when you book a meeting or accept a quote request, the exhibitor or organiser receives the details shown at that moment, and the meeting record includes check-in data such as the QR scan.',
        'Account and technical data: sign-in provider details, authentication events, device and browser type, approximate location derived from your IP address, pages viewed, and error logs.',
        'Commercial records: invoices, payments, and licence or commission records that we are required to keep for accounting and tax purposes.',
        'Files you attach: attachments in support conversations are stored with the message they belong to, and are removed when that message is removed.',
      ],
    },
    {
      heading: '3. How we use it and why',
      bullets: [
        'Provide and operate your workspace and the services inside it.',
        'Verify organisations and decide which commercial features to enable.',
        'Process orders, invoices, payments, refunds, and revenue share.',
        'Send service messages about your account, your orders, and your support requests. These are operational messages, not marketing.',
        'Detect fraud, abuse, and security incidents, and enforce our terms.',
        'Produce operational analytics such as readiness scores and post-show reporting, aggregated so that they do not identify an individual visitor.',
        'Meet legal, tax, and accounting obligations.',
      ],
      paragraphs: [
        'Where we rely on consent, you can withdraw it at any time. Consent for marketing is separate from the consent required to use the platform.',
      ],
    },
    {
      heading: '4. Who we share it with',
      bullets: [
        'Organisers and exhibitors you deal with, for the purpose of the workspace. For example, leads you capture are visible to the exhibitor whose stand they belong to, and an organiser sees the organisations attached to their exhibition.',
        'Service providers and partners you choose to engage, such as stand builders, logistics providers, and infrastructure providers, only to the extent needed to deliver that service.',
        'Professional advisers, auditors, and authorities, where disclosure is required by law or is needed to protect the platform.',
      ],
      paragraphs: [
        'We do not sell personal data. We do not add you to another exhibitor’s or organiser’s marketing list.',
      ],
    },
    {
      heading: '5. International transfers',
      paragraphs: [
        'KAPT operates internationally, so data may be processed outside your country. Where we rely on processors outside your jurisdiction, we require contractual protections and rely on the transfer mechanisms available to us.',
      ],
    },
    {
      heading: '6. How long we keep it',
      bullets: [
        'Account data is kept while your account is active.',
        'Financial, tax, and audit records are kept for the period required by law and for as long as needed to resolve disputes.',
        'Support conversations and their attachments are kept with the ticket so the thread stays useful. They can be removed on request, except where retention is required.',
        'Security logs are kept for a limited period and are then deleted or aggregated.',
      ],
    },
    {
      heading: '7. Security',
      paragraphs: [
        'Access to personal data is limited to the people who need it to operate the platform, and production access is logged. Contact details are stored in a private collection that other users cannot read.',
        'No method of transmission or storage is completely secure, so we do not claim absolute security. If a breach affects your data, we will notify you and the relevant authority as the law requires.',
      ],
    },
    {
      heading: '8. Your rights',
      bullets: [
        'Access and correct your details in your workspace, and ask us to correct anything you cannot edit.',
        'Ask for a copy of the personal data we hold about you.',
        'Ask us to delete data that we are not required to keep.',
        'Object to, or ask us to restrict, processing that is based on consent.',
        'Withdraw marketing consent at any time.',
        'Complain to your local data protection authority.',
      ],
      paragraphs: [
        'To exercise a right, use the Help & Support panel. We respond within the timeframe the law requires and will tell you if we need more information to act.',
      ],
    },
    {
      heading: '9. Cookies and local storage',
      paragraphs: [
        'The platform uses essential browser storage for your session and preferences, including your onboarding draft and any saved views on this device. Optional analytics are used only where you have agreed to them.',
      ],
    },
    {
      heading: '10. Children',
      paragraphs: [
        'The platform is for business users aged 18 or over. We do not knowingly collect data from children.',
      ],
    },
    {
      heading: '11. Automated checks',
      paragraphs: [
        'Organisation verification and risk checks use automated rules to decide whether an account can transact and which records are flagged for human review. These checks inform human decisions; they do not make decisions about you on their own.',
      ],
    },
    {
      heading: '12. Changes to this policy',
      paragraphs: [
        'We update this policy when our processing changes. The version and effective date are shown in the app and recorded when you accept them.',
      ],
    },
    {
      heading: '13. Contact and complaints',
      paragraphs: [
        'Use the Help & Support panel to reach us, to ask for our data protection contact, or to raise a complaint. Requests are logged and answered within the period the law requires.',
      ],
    },
  ],
};

const brandLegalText = (value: string, tenantName: string) =>
  tenantName === 'KAPT' ? value : value.replace(/\bKAPT\b/g, () => tenantName);

export function withTenantBranding(
  document: LegalDocument,
  tenantName = 'KAPT'
): LegalDocument {
  if (!tenantName || tenantName === 'KAPT') return document;
  return {
    ...document,
    title: brandLegalText(document.title, tenantName),
    summary: brandLegalText(document.summary, tenantName),
    sections: document.sections.map((section) => ({
      ...section,
      heading: brandLegalText(section.heading, tenantName),
      paragraphs: section.paragraphs?.map((text) => brandLegalText(text, tenantName)),
      bullets: section.bullets?.map((text) => brandLegalText(text, tenantName)),
    })),
  };
}

export function getLegalDocuments(
  tenantName = 'KAPT'
): Record<LegalDocumentId, LegalDocument> {
  return {
    terms: withTenantBranding(TERMS_DOCUMENT, tenantName),
    privacy: withTenantBranding(PRIVACY_DOCUMENT, tenantName),
  };
}

export const LEGAL_DOCUMENTS: Record<LegalDocumentId, LegalDocument> = {
  terms: TERMS_DOCUMENT,
  privacy: PRIVACY_DOCUMENT,
};

/**
 * Version string format used by the Firestore rules when they validate a
 * submitted acceptance: four digits, hyphen, two digits, hyphen, two digits.
 */
export const LEGAL_VERSION_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
