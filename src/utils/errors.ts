/** Turn an unknown thrown value into a human-readable message. */
export function getErrorMessage(
  error: unknown,
  fallback = 'Something went wrong. Please try again.'
): string {
  if (!error) return fallback;
  if (typeof error === 'string') return error;
  if (error instanceof Error) {
    const message = error.message?.trim();
    if (!message) return fallback;
    // Firestore wraps the useful part in "FirebaseError: ... (permission-denied)."
    return message.replace(/^FirebaseError:\s*/i, '');
  }
  if (typeof error === 'object' && 'message' in error) {
    const message = String((error as { message?: unknown }).message ?? '').trim();
    if (message) return message;
  }
  return fallback;
}
