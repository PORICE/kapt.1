import type {VisitorBookedPass,VisitorSession} from './phase4Service'
const VISITOR_SESSION_PREFIX = 'kapt_visitor_session_';

export function getVisitorSession(exhibitionId: string): VisitorSession | null {
  try {
    const raw = window.localStorage.getItem(`${VISITOR_SESSION_PREFIX}${exhibitionId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as VisitorSession;
    if (!parsed || parsed.exhibitionId !== exhibitionId || !Array.isArray(parsed.sharedWorkspaceIds) ||
        ![parsed.fullName,parsed.email,parsed.company].every(s=>typeof s==='string'&&s.trim()) ||
        (parsed.bookedPasses && !Array.isArray(parsed.bookedPasses)) ||
        typeof parsed.expiresAt !== 'number' || Date.now() >= parsed.expiresAt) {
      window.localStorage.removeItem(`${VISITOR_SESSION_PREFIX}${exhibitionId}`);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveVisitorSession(params: {
  exhibitionId: string;
  exhibitionEndDate?: string;
  fullName: string;
  email: string;
  company: string;
  jobTitle?: string;
  phone?: string;
  sharedWorkspaceId?: string;
  bookedPass?: VisitorBookedPass;
}): VisitorSession {
  const existing = getVisitorSession(params.exhibitionId);
  const sharedSet = new Set<string>(existing?.sharedWorkspaceIds ?? []);
  if (params.sharedWorkspaceId) sharedSet.add(params.sharedWorkspaceId);
  const existingPasses = Array.isArray(existing?.bookedPasses) ? existing.bookedPasses : [];
  const nextPasses = params.bookedPass
    ? [params.bookedPass, ...existingPasses.filter((p) => p.id !== params.bookedPass!.id)].slice(0, 20)
    : existingPasses;

  const now = Date.now();
  const twoHoursMs = 2 * 60 * 60 * 1000;
  let expiresAt = now + twoHoursMs;
  if (params.exhibitionEndDate) {
    const endMs = new Date(`${params.exhibitionEndDate}T23:59:59Z`).getTime();
    if (!Number.isNaN(endMs) && endMs > now) {
      expiresAt = Math.max(expiresAt, Math.min(endMs, now + 14 * 24 * 60 * 60 * 1000));
    }
  }

  const trimmedName = params.fullName.trim();
  const firstName = trimmedName.split(/\s+/)[0] || 'Visitor';
  const next: VisitorSession = {
    exhibitionId: params.exhibitionId,
    fullName: trimmedName,
    firstName,
    email: params.email.trim().toLowerCase(),
    company: params.company.trim(),
    jobTitle: (params.jobTitle ?? '').trim(),
    phone: (params.phone ?? '').trim(),
    sharedWorkspaceIds: Array.from(sharedSet),
    bookedPasses: nextPasses,
    expiresAt,
  };

  try {
    window.localStorage.setItem(`${VISITOR_SESSION_PREFIX}${params.exhibitionId}`, JSON.stringify(next));
  } catch {
    // ignore storage quota failures cleanly
  }
  return next;
}

export function removeVisitorBookedPass(exhibitionId: string, passId: string): VisitorSession | null {
  const existing = getVisitorSession(exhibitionId);
  if (!existing) return null;
  const nextPasses = (existing.bookedPasses ?? []).filter((p) => p.id !== passId);
  const next: VisitorSession = {
    ...existing,
    bookedPasses: nextPasses,
  };
  try {
    window.localStorage.setItem(`${VISITOR_SESSION_PREFIX}${exhibitionId}`, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function clearVisitorSession(exhibitionId: string): void {
  try {
    window.localStorage.removeItem(`${VISITOR_SESSION_PREFIX}${exhibitionId}`);
  } catch {
    // ignore
  }
}
