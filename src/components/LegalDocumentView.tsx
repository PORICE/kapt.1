import React from 'react';
import { LegalDocument } from '../content/legalDocuments';
import { formatDate } from '../utils/format';

/**
 * Renders a published legal document.
 *
 * Used in onboarding, in the re-consent panel, and anywhere else the terms or
 * the privacy policy need to be read. The copy shown here is the same copy
 * that is published to Firestore, so the version a user reads is the version
 * their acceptance is recorded against.
 */
export function LegalDocumentView({
  document,
  showContents = true,
}: {
  document: LegalDocument;
  showContents?: boolean;
}) {
  const anchorId = (heading: string) =>
    `legal-${document.id}-${heading.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase()}`;

  return (
    <article className="mx-auto max-w-[70ch] space-y-5 text-base leading-[1.65] text-[#525866]">
      <header className="border-b border-[#E5E7EB] pb-3">
        <h2 className="font-display text-[17px] font-semibold text-[#111315]">{document.title}</h2>
        <p className="mt-1 text-[13px] text-[#5B6270]">
          Version <span className="font-medium text-[#525866]">{document.version}</span> · effective{' '}
          <span className="font-medium text-[#525866]">{formatDate(document.effectiveDate)}</span>
        </p>
        <p className="mt-2 text-[13px] text-[#525866]">{document.summary}</p>
      </header>

      {showContents && document.sections.length > 4 && (
        <nav aria-label={`${document.title} contents`} className="rounded-[12px] border border-[#E5E7EB] bg-[#F9FAFB] p-3">
          <p className="text-[13px] font-semibold text-[#111315]">Contents</p>
          <ol className="mt-1.5 grid grid-cols-1 gap-x-4 gap-y-1 text-[13px] sm:grid-cols-2">
            {document.sections.map((section) => (
              <li key={section.heading}>
                <a
                  href={`#${anchorId(section.heading)}`}
                  className="text-[#525866] underline underline-offset-2 hover:text-[#111315] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315] focus-visible:ring-offset-1"
                >
                  {section.heading}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      )}

      {document.sections.map((section) => (
        <section key={section.heading} id={anchorId(section.heading)} className="scroll-mt-4">
          <h3 className="font-display text-[14px] font-semibold text-[#111315]">{section.heading}</h3>
          {section.paragraphs?.map((paragraph) => (
            <p key={paragraph.slice(0, 48)} className="mt-1.5">
              {paragraph}
            </p>
          ))}
          {section.bullets && section.bullets.length > 0 && (
            <ul className="mt-1.5 list-disc space-y-1 pl-5">
              {section.bullets.map((bullet) => (
                <li key={bullet.slice(0, 48)}>{bullet}</li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </article>
  );
}
