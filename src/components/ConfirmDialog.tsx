import React, { useId } from 'react';
import { AlertTriangle, HelpCircle, X } from 'lucide-react';
import { Modal } from './Modal';
import { useI18n } from '../i18n/useI18n';

export interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Non-blocking accessible confirmation dialog replacing window.confirm().
 */
export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  title,
  message,
  confirmLabel,
  cancelLabel,
  variant = 'primary',
  onConfirm,
  onCancel,
}) => {
  const { t } = useI18n();
  const titleId = useId();
  const isDanger = variant === 'danger';

  return (
    <Modal isOpen={isOpen} onClose={onCancel} titleId={titleId} maxWidthClass="sm:max-w-md">
      <div className="p-6">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <div
              className={`p-2.5 rounded-xl shrink-0 ${
                isDanger ? 'bg-red-50 text-red-600' : 'bg-indigo-50 text-indigo-600'
              }`}
            >
              {isDanger ? <AlertTriangle className="w-5 h-5" /> : <HelpCircle className="w-5 h-5" />}
            </div>
            <h1 id={titleId} className="text-lg font-bold text-gray-900">
              {title}
            </h1>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label={t('common.closeConfirmAria')}
            className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-gray-600 leading-relaxed mb-6">{message}</p>

        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 sm:gap-3 pb-safe sm:pb-0">
          <button
            type="button"
            autoFocus={isDanger}
            onClick={onCancel}
            className="w-full sm:w-auto px-4 py-2.5 sm:py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl sm:rounded-lg transition-colors"
          >
            {cancelLabel ?? t('common.cancel')}
          </button>
          <button
            type="button"
            autoFocus={!isDanger}
            onClick={() => {
              onConfirm();
              onCancel();
            }}
            className={`w-full sm:w-auto px-4 py-2.5 sm:py-2 text-sm font-semibold text-white rounded-xl sm:rounded-lg shadow-sm transition-colors ${
              isDanger
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-indigo-600 hover:bg-indigo-700'
            }`}
          >
            {confirmLabel ?? t('common.confirm')}
          </button>
        </div>
      </div>
    </Modal>
  );
};
