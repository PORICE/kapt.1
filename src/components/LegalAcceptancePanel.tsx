import { Button as UiButton } from '@/components/ui/button'
import React, { useEffect, useState } from 'react';
import { Drawer, Button } from '../design-system/components/Primitives';
import { notify } from '../design-system/components/Feedback';
import { getLegalDocuments, LegalDocumentId } from '../content/legalDocuments';
import { getTenantProfile } from '../tenant/tenantProfile';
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

  const documents = getLegalDocuments(getTenantProfile().name);
  const termsVersion = requiredVersions?.terms ?? documents.terms.version;
  const privacyVersion = requiredVersions?.privacy ?? documents.privacy.version;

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
      const message = err instanceof Error ? err.message : 'The acceptance could not be recorded.';
      const permissionIssue = /missing or insufficient permissions/i.test(message);
      notify.error(
        permissionIssue ? 'Legal acceptance could not be saved' : message,
        permissionIssue
          ? 'The published Terms/Privacy documents may be missing or mismatched in Firestore. Ask a Super Admin to use “Publish legal documents”, then try again.'
          : 'If this persists, ask a platform administrator to check the published legal documents.'
      );
    } finally {
      setSaving(false);
    }
  };

  const document = documents[tab];

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Review and accept the legal documents"
      ariaLabel="Review and accept the legal documents"
      widthClass="w-[min(94vw,620px)]"
    >
      <div className="h-full overflow-y-auto p-4 sm:p-6">
        <div role="group" aria-label="Legal document" className="mb-4 grid grid-cols-2 gap-2">
          {(['terms', 'privacy'] as LegalDocumentId[]).map((id) => {
            const active = tab === id;
            return (
              <UiButton variant="plain" size="custom"
                key={id}
                type="button"
                onClick={() => setTab(id)}
                aria-pressed={active}
                className={`inline-flex min-h-[44px] flex-1 items-center justify-center rounded-lg border px-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 ${
                  active
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-foreground hover:bg-secondary'
                }`}
              >
                {id === 'terms' ? 'Terms of Service' : 'Privacy Policy'}
              </UiButton>
            );
          })}
        </div>

        <LegalDocumentView document={document} />

        <div className="mt-6 rounded-lg border border-border bg-secondary p-4">
          <label className="flex items-start gap-3 text-base text-foreground">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(event) => setAccepted(event.target.checked)}
              className="mt-1 h-4 w-4 rounded border-border accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
