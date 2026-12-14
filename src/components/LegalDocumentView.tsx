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
    <article className="mx-auto max-w-[70ch] space-y-4 text-base leading-[1.65] text-muted-foreground">
      <header className="border-b border-border pb-4">
        <h2 className="font-display text-xl font-semibold text-foreground">{document.title}</h2>
        <p className="mt-1 text-sm text-subtle">
          Version <span className="font-medium text-muted-foreground">{document.version}</span> · effective{' '}
          <span className="font-medium text-muted-foreground">{formatDate(document.effectiveDate)}</span>
        </p>
        <p className="mt-2 text-sm text-muted-foreground">{document.summary}</p>
      </header>

      {showContents && document.sections.length > 4 && (
        <nav aria-label={`${document.title} contents`} className="rounded-lg border border-border bg-secondary p-4">
          <p className="text-sm font-semibold text-foreground">Contents</p>
          <ol className="mt-2 grid grid-cols-1 gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
            {document.sections.map((section) => (
              <li key={section.heading}>
                <a
                  href={`#${anchorId(section.heading)}`}
                  className="text-muted-foreground underline underline-offset-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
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
          <h3 className="font-display text-sm font-semibold text-foreground">{section.heading}</h3>
          {section.paragraphs?.map((paragraph) => (
            <p key={paragraph.slice(0, 48)} className="mt-2">
              {paragraph}
            </p>
          ))}
          {section.bullets && section.bullets.length > 0 && (
            <ul className="mt-2 list-disc space-y-2 pl-4">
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
