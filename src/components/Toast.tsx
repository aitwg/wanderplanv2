import React, { useEffect, useRef, useCallback } from 'react';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';
import { useI18n } from '../i18n/useI18n';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
  actionLabel?: string;
  onAction?: () => void;
  durationMs?: number;
}

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
  suppressed?: boolean;
}

const TOAST_STYLES: Record<ToastType, { bg: string; icon: React.ReactNode }> = {
  success: {
    bg: 'bg-white border-green-200 text-gray-900',
    icon: <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0" />,
  },
  error: {
    bg: 'bg-white border-red-200 text-gray-900',
    icon: <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />,
  },
  warning: {
    bg: 'bg-white border-amber-200 text-gray-900',
    icon: <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />,
  },
  info: {
    bg: 'bg-white border-indigo-200 text-gray-900',
    icon: <Info className="w-5 h-5 text-indigo-600 shrink-0" />,
  },
};

const SingleToast: React.FC<{
  toast: ToastItem;
  onDismiss: (id: string) => void;
}> = ({ toast, onDismiss }) => {
  const { t } = useI18n();
  const timerRef = useRef<number | null>(null);
  const pausedRef = useRef(false);
  const duration = toast.durationMs ?? (toast.actionLabel ? 6000 : 4000);

  const startTimer = useCallback(() => {
    if (duration <= 0) return;
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      if (!pausedRef.current) {
        onDismiss(toast.id);
      }
    }, duration);
  }, [duration, onDismiss, toast.id]);

  useEffect(() => {
    startTimer();
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [startTimer]);

  const style = TOAST_STYLES[toast.type];

  return (
    <div
      role={toast.type === 'error' ? 'alert' : 'status'}
      onMouseEnter={() => {
        pausedRef.current = true;
        if (timerRef.current) window.clearTimeout(timerRef.current);
      }}
      onMouseLeave={() => {
        pausedRef.current = false;
        startTimer();
      }}
      onFocus={() => {
        pausedRef.current = true;
        if (timerRef.current) window.clearTimeout(timerRef.current);
      }}
      onBlur={() => {
        pausedRef.current = false;
        startTimer();
      }}
      className={`pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl border shadow-lg max-w-sm w-full animate-fadeIn ${style.bg}`}
    >
      {style.icon}
      <p className="text-sm font-medium flex-1 break-words">{toast.message}</p>
      {toast.actionLabel && toast.onAction && (
        <button
          type="button"
          onClick={() => {
            toast.onAction?.();
            onDismiss(toast.id);
          }}
          className="text-xs font-bold text-indigo-600 hover:text-indigo-800 px-2 py-1 rounded-md hover:bg-indigo-50 transition-colors shrink-0"
        >
          {toast.actionLabel}
        </button>
      )}
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label={t('common.dismissNotificationAria')}
        className="p-1 text-gray-400 hover:text-gray-600 rounded-md hover:bg-gray-100 transition-colors shrink-0"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};

/**
 * Accessible toast region positioned in a consistent viewport corner.
 * Hidden when modal dialogs are open so screen-reader focus/inert states don't collide.
 */
export const ToastContainer: React.FC<ToastContainerProps> = ({
  toasts,
  onDismiss,
  suppressed = false,
}) => {
  if (suppressed || toasts.length === 0) return null;

  return (
    <div
      role="region"
      aria-label="Notifications"
      className="no-print fixed bottom-4 right-4 left-4 sm:left-auto z-40 flex flex-col items-end gap-2 pointer-events-none pb-safe"
    >
      {toasts.map((t) => (
        <SingleToast key={t.id} toast={t} onDismiss={onDismiss} />
      ))}
    </div>
  );
};
