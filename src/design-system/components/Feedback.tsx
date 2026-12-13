import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

/* ------------------------------------------------------------------ */
/* Toasts                                                             */
/* ------------------------------------------------------------------ */

export type ToastTone = 'success' | 'error' | 'info';

export interface ToastAction {
  label: string;
  onClick: () => void | Promise<void>;
}

export interface ToastOptions {
  description?: string;
  /** Milliseconds before auto-dismiss. Errors default to 8000, others to 4500. */
  duration?: number;
  /** Optional inline action, e.g. "Undo". */
  action?: ToastAction;
}

interface ToastRecord extends ToastOptions {
  id: number;
  tone: ToastTone;
  message: string;
}

interface ToastApi {
  success: (message: string, options?: ToastOptions) => void;
  error: (message: string, options?: ToastOptions) => void;
  info: (message: string, options?: ToastOptions) => void;
  dismiss: (id: number) => void;
}

const ToastContext = React.createContext<ToastApi | null>(null);
let globalToastApi: ToastApi | null = null;
let toastSequence = 0;

/**
 * Fire a toast from anywhere, including plain async helpers that are not
 * React components. No-ops if the ToastProvider is not mounted yet.
 * The optional second argument is a human-readable description.
 */
export const notify = {
  success: (message: string, description?: string) =>
    globalToastApi?.success(message, description ? { description } : undefined),
  error: (message: string, description?: string) =>
    globalToastApi?.error(message, description ? { description } : undefined),
  info: (message: string, description?: string) =>
    globalToastApi?.info(message, description ? { description } : undefined),
  /**
   * Success toast with an inline action (used for undo of reversible bulk
   * actions). The action runs when the operator presses the button.
   */
  successWithAction: (message: string, action: ToastAction, description?: string) =>
    globalToastApi?.success(
      message,
      description ? { description, action, duration: 10000 } : { action, duration: 10000 }
    ),
};

export function useToast(): ToastApi {
  const api = React.useContext(ToastContext);
  if (!api) {
    throw new Error('useToast must be used inside a <ToastProvider>.');
  }
  return api;
}

const TONE_STYLES: Record<
  ToastTone,
  { border: string; icon: React.ReactNode; label: string }
> = {
  success: {
    border: 'border-l-[#16A34A]',
    icon: <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" aria-hidden="true" />,
    label: 'Success',
  },
  error: {
    border: 'border-l-[#DC2626]',
    icon: <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0" aria-hidden="true" />,
    label: 'Error',
  },
  info: {
    border: 'border-l-[#2563EB]',
    icon: <Info className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />,
    label: 'Information',
  },
};

function ToastItem({
  toast,
  onDismiss,
}: {
  toast: ToastRecord;
  onDismiss: (id: number) => void;
}) {
  const duration = toast.duration ?? (toast.tone === 'error' ? 8000 : 4500);
  React.useEffect(() => {
    const timer = window.setTimeout(() => onDismiss(toast.id), duration);
    return () => window.clearTimeout(timer);
  }, [toast.id, duration, onDismiss]);

  const style = TONE_STYLES[toast.tone];

  return (
    <div
      role={toast.tone === 'error' ? 'alert' : 'status'}
      className={`pointer-events-auto w-[min(92vw,380px)] rounded-[14px] border border-[#E5E7EB]/80 bg-white shadow-[0_12px_32px_rgba(17,19,21,0.14)] border-l-4 ${style.border} p-3.5 pr-9 relative`}
    >
      <div className="flex items-start gap-2.5">
        {style.icon}
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-[#111315] leading-snug">
            {toast.message}
          </p>
          {toast.description && (
            <p className="mt-0.5 text-[13px] text-[#525866] leading-relaxed break-words">
              {toast.description}
            </p>
          )}
          {toast.action && (
            <button
              type="button"
              onClick={() => {
                toast.action?.onClick();
                onDismiss(toast.id);
              }}
              className="mt-2 inline-flex min-h-11 items-center rounded-[8px] border border-[#E5E7EB] bg-white px-3 text-[12px] font-medium text-[#111315] transition-colors hover:bg-[#F2F4F7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315]"
            >
              {toast.action.label}
            </button>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
        className="absolute top-1 right-1 inline-flex h-11 w-11 items-center justify-center rounded-[8px] text-[#525866] hover:bg-[#F2F4F7] hover:text-[#111315] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315] cursor-pointer"
      >
        <X className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<ToastRecord[]>([]);

  const dismiss = React.useCallback((id: number) => {
    setToasts((current) => current.filter((t) => t.id !== id));
  }, []);

  const api = React.useMemo<ToastApi>(() => {
    const push = (tone: ToastTone, message: string, options?: ToastOptions) => {
      const id = ++toastSequence;
      setToasts((current) => [...current.slice(-4), { id, tone, message, ...options }]);
    };
    return {
      success: (message, options) => push('success', message, options),
      error: (message, options) => push('error', message, options),
      info: (message, options) => push('info', message, options),
      dismiss,
    };
  }, [dismiss]);

  React.useEffect(() => {
    globalToastApi = api;
    return () => {
      if (globalToastApi === api) globalToastApi = null;
    };
  }, [api]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-label="Notifications"
        aria-live="polite"
        className="pointer-events-none fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-[4vw] sm:right-4 z-[120] flex flex-col gap-2"
      >
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/* ------------------------------------------------------------------ */
/* Confirmation dialog                                                */
/* ------------------------------------------------------------------ */

export interface ConfirmOptions {
  title: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
  /** Ask the operator to record why the action was taken. */
  requireReason?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
}

export interface ConfirmResult {
  confirmed: boolean;
  reason?: string;
}

type ConfirmFn = (options: ConfirmOptions) => Promise<ConfirmResult>;

const ConfirmContext = React.createContext<ConfirmFn | null>(null);

export function useConfirm(): ConfirmFn {
  const confirm = React.useContext(ConfirmContext);
  if (!confirm) {
    throw new Error('useConfirm must be used inside a <ConfirmProvider>.');
  }
  return confirm;
}

interface ToolkitProviderProps {
  children: React.ReactNode;
}

export function ToolkitProvider({ children }: ToolkitProviderProps) {
  return (
    <ToastProvider>
      <ConfirmProvider>{children}</ConfirmProvider>
    </ToastProvider>
  );
}

export function ConfirmProvider({ children }: ToolkitProviderProps) {
  const dialogRef = React.useRef<HTMLDialogElement>(null);
  const resolverRef = React.useRef<((result: ConfirmResult) => void) | null>(null);
  const reasonRef = React.useRef<HTMLTextAreaElement>(null);
  const [request, setRequest] = React.useState<ConfirmOptions | null>(null);
  const [reason, setReason] = React.useState('');

  const settle = React.useCallback((result: ConfirmResult) => {
    const resolver = resolverRef.current;
    resolverRef.current = null;
    setRequest(null);
    setReason('');
    if (dialogRef.current?.open) dialogRef.current.close();
    resolver?.(result);
  }, []);

  const confirm = React.useCallback<ConfirmFn>(
    (options) =>
      new Promise<ConfirmResult>((resolve) => {
        // Resolve any dialog that is still open before queuing the next one.
        if (resolverRef.current) {
          resolverRef.current({ confirmed: false });
        }
        resolverRef.current = resolve;
        setReason('');
        setRequest(options);
      }),
    []
  );

  React.useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !request) return;
    if (!dialog.open) dialog.showModal();
    const timer = window.setTimeout(() => {
      if (request.requireReason) reasonRef.current?.focus();
      else dialog.querySelector<HTMLButtonElement>('[data-confirm-primary]')?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [request]);

  const tone = request?.tone ?? 'primary';
  const confirmDisabled =
    Boolean(request?.requireReason) && reason.trim().length === 0;

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <dialog
        ref={dialogRef}
        aria-labelledby="kapt-confirm-title"
        aria-describedby={request?.description ? 'kapt-confirm-description' : undefined}
        onCancel={(event) => {
          event.preventDefault();
          settle({ confirmed: false });
        }}
        onClose={() => {
          if (resolverRef.current) settle({ confirmed: false });
        }}
        className="m-auto w-[min(94vw,480px)] rounded-[20px] border border-[#E5E7EB]/80 bg-white p-0 shadow-[0_20px_48px_rgba(17,19,21,0.16)] backdrop:bg-black/35"
      >
        {request && (
          <div className="p-4 sm:p-6">
            <div className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className={`mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                  tone === 'danger'
                    ? 'bg-[#FEF2F2] text-[#DC2626]'
                    : 'bg-[#F2F4F7] text-[#111315]'
                }`}
              >
                <AlertTriangle className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h2
                  id="kapt-confirm-title"
                  className="font-display text-[18px] font-semibold tracking-[-0.015em] text-[#111315]"
                >
                  {request.title}
                </h2>
                {request.description && (
                  <div
                    id="kapt-confirm-description"
                    className="mt-1.5 text-[13px] leading-relaxed text-[#525866]"
                  >
                    {request.description}
                  </div>
                )}
              </div>
            </div>

            {request.requireReason && (
              <div className="mt-4">
                <label
                  htmlFor="kapt-confirm-reason"
                  className="mb-1 block text-[13px] font-medium text-[#525866]"
                >
                  {request.reasonLabel ?? 'Reason (required)'}
                </label>
                <textarea
                  id="kapt-confirm-reason"
                  ref={reasonRef}
                  rows={3}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder={request.reasonPlaceholder ?? 'Explain why this change is being made…'}
                  className="w-full rounded-[10px] border border-[#E5E7EB] bg-[#F6F7F9] px-3.5 py-2.5 text-[13px] text-[#111315] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#111315]"
                />
              </div>
            )}

            <div className="mt-6 border-t border-[#E5E7EB] pt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => settle({ confirmed: false })}
                className="inline-flex min-h-11 items-center justify-center rounded-[10px] border border-[#E5E7EB] bg-white px-4 text-[13px] font-medium text-[#111315] transition-colors hover:bg-[#F6F7F9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315] focus-visible:ring-offset-2 cursor-pointer"
              >
                {request.cancelLabel ?? 'Cancel'}
              </button>
              <button
                type="button"
                data-confirm-primary
                disabled={confirmDisabled}
                onClick={() => {
                  settle({
                    confirmed: true,
                    reason: request.requireReason ? reason.trim() : undefined,
                  });
                }}
                className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] px-4 text-[13px] font-medium text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111315] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer ${
                  tone === 'danger'
                    ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                    : 'bg-[#111315] hover:bg-[#26292E]'
                }`}
              >
                {request.confirmLabel ?? 'Confirm'}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </ConfirmContext.Provider>
  );
}
