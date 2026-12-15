import { TooltipProvider } from '@/components/ui/tooltip'
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea';
import React from 'react';
import { Toaster } from '@/components/ui/sonner'
import { toast } from 'sonner'
import { ExportToast } from '@/components/ExportToast'
import {
  registerReportExportHandler,
  ReportExportToastPayload,
} from '@/utils/exportNotification'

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

interface ToastApi {
  success: (message: string, options?: ToastOptions) => void;
  error: (message: string, options?: ToastOptions) => void;
  info: (message: string, options?: ToastOptions) => void;
  reportExport: (payload: ReportExportToastPayload) => void;
  dismiss: (id: number) => void;
}

const ToastContext = React.createContext<ToastApi | null>(null);
let globalToastApi: ToastApi | null = null;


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
  reportExport: (payload: ReportExportToastPayload) =>
    globalToastApi?.reportExport(payload),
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

const api: ToastApi = {
  success: (message, options) => { toast.success(message, { duration: 4000, ...options }) },
  error: (message, options) => { toast.error(message, { duration: 8000, ...options }) },
  info: (message, options) => { toast.info(message, { duration: 5000, ...options }) },
  reportExport: (payload) => {
    toast.custom(
      (id) => <ExportToast payload={payload} onDismiss={() => toast.dismiss(id)} />,
      {
        duration: payload.duration ?? 5000,
        unstyled: true,
        className: 'bg-transparent border-0 p-0 shadow-none',
      }
    );
  },
  dismiss: id => { toast.dismiss(id) },
}

export function ToastProvider({ children }: ToolkitProviderProps) {
  const [phone, setPhone] = React.useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches
  )
  React.useEffect(() => {
    const query = window.matchMedia('(max-width: 767px)')
    const update = () => setPhone(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  React.useEffect(() => {
    globalToastApi = api
    registerReportExportHandler(api.reportExport)
    return () => {
      globalToastApi = null
      registerReportExportHandler(null)
    }
  }, [])
  return <ToastContext.Provider value={api}>
    {children}
    <Toaster closeButton position={phone ? 'top-center' : 'bottom-right'} mobileOffset={16} toastOptions={{
      classNames: {toast: 'rounded-xl border-border bg-card text-foreground', description:'text-muted-foreground'}
    }} />
  </ToastContext.Provider>
}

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
      <TooltipProvider delayDuration={350}><ConfirmProvider>{children}</ConfirmProvider></TooltipProvider>
    </ToastProvider>
  );
}

export function ConfirmProvider({ children }: ToolkitProviderProps) {
  const resolverRef = React.useRef<((result: ConfirmResult) => void) | null>(null);
  const reasonRef = React.useRef<HTMLTextAreaElement>(null);
  const [request, setRequest] = React.useState<ConfirmOptions | null>(null);
  const [reason, setReason] = React.useState('');

  const settle = React.useCallback((result: ConfirmResult) => {
    const resolver = resolverRef.current;
    resolverRef.current = null;
    setRequest(null);
    setReason('');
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

  const opener = React.useRef<HTMLElement | null>(null)
  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <AlertDialog open={!!request} onOpenChange={next => { if (!next) settle({ confirmed: false }) }}>
        {request && (
          <AlertDialogContent className="max-h-[90dvh] overflow-auto rounded-2xl p-4 sm:max-w-[440px] sm:p-6"
            onOpenAutoFocus={event => {
              opener.current = document.activeElement as HTMLElement
              if (reasonRef.current) { event.preventDefault(); reasonRef.current.focus() }
            }}
            onCloseAutoFocus={event => {
              if (opener.current?.isConnected) { event.preventDefault(); opener.current.focus() }
            }}>
            <AlertDialogTitle className="text-lg">{request.title}</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="text-sm leading-relaxed text-muted-foreground">{request.description ?? 'Please confirm this action.'}</div>
            </AlertDialogDescription>
            {request.requireReason && <label className="grid gap-2 text-sm font-medium">
              {request.reasonLabel ?? 'Reason (required)'}
              <Textarea ref={reasonRef} value={reason} required rows={3} onChange={e => setReason(e.target.value)}
                placeholder={request.reasonPlaceholder ?? 'Explain why this action is needed.'} />
            </label>}
            <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
              <AlertDialogCancel className="min-h-11">{request.cancelLabel ?? 'Cancel'}</AlertDialogCancel>
              <Button variant={request.tone === 'danger' ? 'destructive' : 'default'}
                disabled={!!request.requireReason && !reason.trim()}
                onClick={() => settle({confirmed:true, reason:request.requireReason ? reason.trim() : undefined})}>
                {request.confirmLabel ?? 'Confirm'}
              </Button>
            </div>
          </AlertDialogContent>
        )}
      </AlertDialog>
    </ConfirmContext.Provider>
  )
}
