import { Button as UiButton } from '@/components/ui/button'
import React, { useEffect, useState } from 'react';
import { Drawer, Button } from '../design-system/components/Primitives';
import { notify } from '../design-system/components/Feedback';
import { LEGAL_DOCUMENTS, LegalDocumentId } from '../content/legalDocuments';
import { LegalDocumentView } from './LegalDocumentView';
import { updateLegalAcceptance } from '../firebase/kaptService';
import { useAuth } from '../firebase/authContext';

/**
 * Re-consent panel.
 *
 * Shown when an existing account has not accepted the currently published
 * version of the Terms of Service or the Privacy Policy. The acceptance is
 * written with a server timestamp, and the Firestore rules reject the write
 * unless the submitted versions are the published ones — so the record on the
 * account cannot claim a version the user never saw.
 */
export function LegalAcceptancePanel({
  open,
  onClose,
  onAccepted,
  requiredVersions,
}: {
  open: boolean;
  onClose: () => void;
  onAccepted?: () => void;
  /** Published versions the account must accept. */
  requiredVersions?: { terms: string; privacy: string };
}) {
  const { user, refreshProfile } = useAuth();
  const [tab, setTab] = useState<LegalDocumentId>('terms');
  const [accepted, setAccepted] = useState(false);
  const [saving, setSaving] = useState(false);

  const termsVersion = requiredVersions?.terms ?? LEGAL_DOCUMENTS.terms.version;
  const privacyVersion = requiredVersions?.privacy ?? LEGAL_DOCUMENTS.privacy.version;

  useEffect(() => {
    if (!open) {
      setAccepted(false);
      setTab('terms');
    }
  }, [open]);

  const handleAccept = async () => {
    if (!user) return;
    setSaving(true);
    try {
      await updateLegalAcceptance({
        uid: user.uid,
        termsVersion,
        privacyVersion,
      });
      await refreshProfile();
      notify.success(
        'Legal acceptance recorded',
        `Terms ${termsVersion} and Privacy Policy ${privacyVersion} accepted. The timestamp is recorded by the server.`
      );
      setAccepted(false);
      onAccepted?.();
    } catch (err) {
      notify.error(
        err instanceof Error ? err.message : 'The acceptance could not be recorded.',
        'If this persists, ask a platform administrator to check the published legal documents.'
      );
    } finally {
      setSaving(false);
    }
  };

  const document = LEGAL_DOCUMENTS[tab];

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Review and accept the legal documents"
      ariaLabel="Review and accept the legal documents"
      widthClass="w-[min(94vw,620px)]"
    >
      <div className="h-full overflow-y-auto p-6">
        <div role="group" aria-label="Legal document" className="mb-4 flex gap-2">
          {(['terms', 'privacy'] as LegalDocumentId[]).map((id) => {
            const active = tab === id;
            const version = id === 'terms' ? termsVersion : privacyVersion;
            return (
              <UiButton variant="plain" size="custom"
                key={id}
                type="button"
                onClick={() => setTab(id)}
                aria-pressed={active}
                className={`inline-flex min-h-[44px] flex-1 items-center justify-center rounded-[10px] border px-3 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315] focus-visible:ring-offset-1 ${
                  active
                    ? 'border-[#111315] bg-[#111315] text-white'
                    : 'border-[#E5E7EB] bg-white text-[#111315] hover:bg-[#F2F4F7]'
                }`}
              >
                {id === 'terms' ? 'Terms of Service' : 'Privacy Policy'}
                <span className={`ml-2 text-[12px] ${active ? 'text-white/80' : 'text-[#5B6270]'}`}>
                  {version}
                </span>
              </UiButton>
            );
          })}
        </div>

        <LegalDocumentView document={document} />

        <div className="mt-6 rounded-[12px] border border-[#E5E7EB] bg-[#F9FAFB] p-4">
          <label className="flex items-start gap-2.5 text-[13px] text-[#525866]">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(event) => setAccepted(event.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-[#E5E7EB] accent-[#111315] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315]"
            />
            <span>
              I have read the Terms of Service (version {termsVersion}) and the Privacy Policy (version{' '}
              {privacyVersion}), and I accept them for my account.
            </span>
          </label>

          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" onClick={onClose}>
              Not now
            </Button>
            <Button type="button" variant="primary" disabled={!accepted || saving} onClick={() => void handleAccept()}>
              {saving ? 'Recording…' : 'Accept and continue'}
            </Button>
          </div>
        </div>
      </div>
    </Drawer>
  );
}
