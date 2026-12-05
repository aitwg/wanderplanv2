import React, { useState, useEffect, useId, useMemo } from 'react';
import { X, Loader2, CheckCircle2, AlertCircle, RotateCcw } from 'lucide-react';
import { Modal } from './Modal';
import { useI18n } from '../i18n/useI18n';
import {
  DEFAULT_AI_SETTINGS,
  PRESET_MODELS,
  resolveChatCompletionsUrl,
  testOpenAICompatibleConnection,
  type AISettings,
} from '../services/openaiCompatible';
import type { ToastType } from './Toast';

interface AISettingsModalProps {
  isOpen: boolean;
  settings: AISettings;
  onSave: (nextSettings: AISettings) => void;
  onClose: () => void;
  onNotify?: (message: string, type: ToastType) => void;
}

const OpenAILogo = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6 text-gray-900 shrink-0" aria-hidden="true">
    <path d="M22.282 9.821a5.985 5.985 0 0 0-.516-4.91 6.046 6.046 0 0 0-6.51-2.9A6.065 6.065 0 0 0 4.981 4.18a5.985 5.985 0 0 0-3.998 2.9 6.046 6.046 0 0 0 .743 7.097 5.98 5.98 0 0 0 .51 4.911 6.051 6.051 0 0 0 6.515 2.9A5.985 5.985 0 0 0 13.26 24a6.056 6.056 0 0 0 5.772-4.206 5.99 5.99 0 0 0 3.997-2.9 6.056 6.056 0 0 0-.747-7.073zM13.26 22.43a4.476 4.476 0 0 1-2.876-1.04l.141-.081 4.779-2.758a.795.795 0 0 0 .392-.681v-6.737l2.02 1.168a.071.071 0 0 1 .038.052v5.583a4.504 4.504 0 0 1-4.494 4.494zM3.6 18.304a4.47 4.47 0 0 1-.535-3.014l.142.085 4.783 2.759a.771.771 0 0 0 .78 0l5.843-3.369v2.332a.08.08 0 0 1-.033.062L9.74 19.95a4.5 4.5 0 0 1-6.14-1.646zM2.34 7.896a4.485 4.485 0 0 1 2.366-1.973V11.6a.766.766 0 0 0 .388.676l5.815 3.355-2.02 1.168a.076.076 0 0 1-.071 0l-4.83-2.786A4.504 4.504 0 0 1 2.34 7.872zm16.597 3.855l-5.833-3.387L15.119 7.2a.076.076 0 0 1 .071 0l4.83 2.791a4.494 4.494 0 0 1-.676 8.105v-5.678a.79.79 0 0 0-.407-.667zm2.01-3.023l-.141-.085-4.774-2.782a.776.776 0 0 0-.785 0L9.409 9.23V6.897a.066.066 0 0 1 .028-.061l4.83-2.787a4.5 4.5 0 0 1 6.68 4.66zm-12.64 4.135l-2.02-1.164a.08.08 0 0 1-.038-.057V6.075a4.5 4.5 0 0 1 7.375-3.453l-.142.08L8.704 5.46a.795.795 0 0 0-.393.681zm1.097-2.365l2.602-1.5 2.607 1.5v2.999l-2.597 1.5-2.607-1.5z" />
  </svg>
);

export const AISettingsModal: React.FC<AISettingsModalProps> = ({
  isOpen,
  settings,
  onSave,
  onClose,
  onNotify,
}) => {
  const { t } = useI18n();
  const [form, setForm] = useState<AISettings>(settings);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const titleId = useId();
  const apiKeyId = useId();
  const showKeyId = useId();
  const serviceNameId = useId();
  const modelId = useId();
  const customModelCheckId = useId();
  const apiUrlId = useId();

  useEffect(() => {
    if (isOpen) {
      setForm(settings);
      setShowKey(false);
      setTesting(false);
      setTestResult(null);
    }
  }, [isOpen, settings]);

  const resolvedEndpoint = useMemo(() => {
    try {
      return resolveChatCompletionsUrl(form.apiUrl);
    } catch {
      return '';
    }
  }, [form.apiUrl]);

  const displayServiceName = form.serviceName.trim() || t('aiSettings.defaultServiceName');

  const handleTest = async () => {
    if (!form.apiKey.trim()) {
      setTestResult({ ok: false, message: t('aiSettings.missingKeyError') });
      return;
    }

    setTesting(true);
    setTestResult(null);
    try {
      const { latencyMs, reply } = await testOpenAICompatibleConnection(form);
      setTestResult({
        ok: true,
        message: t('aiSettings.testSuccess', { ms: latencyMs, reply }),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setTestResult({
        ok: false,
        message: t('aiSettings.testFailed', { error: msg }),
      });
    } finally {
      setTesting(false);
    }
  };

  const handleReset = () => {
    setForm({
      ...DEFAULT_AI_SETTINGS,
      serviceName: t('aiSettings.defaultServiceName'),
    });
    setTestResult(null);
    onNotify?.(t('aiSettings.resetToast'), 'info');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...form,
      apiKey: form.apiKey.trim(),
      serviceName: form.serviceName.trim() || t('aiSettings.defaultServiceName'),
      model: form.model.trim() || DEFAULT_AI_SETTINGS.model,
      apiUrl: form.apiUrl.trim() || DEFAULT_AI_SETTINGS.apiUrl,
    });
    onNotify?.(t('aiSettings.savedToast'), 'success');
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} titleId={titleId} maxWidthClass="sm:max-w-lg">
      {/* Header matching screenshot layout */}
      <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between gap-3 bg-white shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <OpenAILogo />
          <h1 id={titleId} className="text-lg sm:text-xl font-bold text-gray-900 truncate">
            {displayServiceName}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleTest}
            disabled={testing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs sm:text-sm font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors disabled:opacity-60"
          >
            {testing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" aria-hidden="true" />
            ) : (
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" aria-hidden="true" />
            )}
            <span>{testing ? t('aiSettings.testing') : t('aiSettings.testService')}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('aiSettings.closeAria')}
            className="p-1.5 hover:bg-gray-100 rounded-full transition-colors text-gray-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
        <div className="p-6 space-y-5 overflow-y-auto flex-1">
          <p className="text-sm text-gray-600 leading-relaxed">{t('aiSettings.description')}</p>

          <p className="text-sm font-medium text-rose-600 leading-relaxed">
            {t('aiSettings.keyNotice', { serviceName: displayServiceName })}
          </p>

          {testResult && (
            <div
              role="status"
              className={`p-3 rounded-xl border text-xs sm:text-sm flex items-start gap-2.5 ${
                testResult.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              )}
              <span className="break-words">{testResult.message}</span>
            </div>
          )}

          {/* APIKEY */}
          <div>
            <label htmlFor={apiKeyId} className="block text-sm font-medium text-gray-700 mb-1.5">
              {t('aiSettings.apiKeyLabel')}
            </label>
            <input
              id={apiKeyId}
              type={showKey ? 'text' : 'password'}
              value={form.apiKey}
              onChange={(e) => setForm((prev) => ({ ...prev, apiKey: e.target.value }))}
              placeholder={t('aiSettings.apiKeyPlaceholder')}
              autoComplete="off"
              spellCheck={false}
              className="w-full px-3.5 py-2.5 bg-white text-gray-900 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none text-base sm:text-sm font-mono"
            />
            <label
              htmlFor={showKeyId}
              className="mt-2 inline-flex items-center gap-2 text-sm text-gray-700 cursor-pointer select-none"
            >
              <input
                id={showKeyId}
                type="checkbox"
                checked={showKey}
                onChange={(e) => setShowKey(e.target.checked)}
                className="w-4 h-4 rounded border-gray-300 accent-rose-500 cursor-pointer"
              />
              <span>{t('aiSettings.showKey')}</span>
            </label>
          </div>

          {/* Custom Service Name */}
          <div>
            <label
              htmlFor={serviceNameId}
              className="block text-sm font-medium text-gray-700 mb-1.5"
            >
              {t('aiSettings.serviceNameLabel')}
            </label>
            <input
              id={serviceNameId}
              type="text"
              value={form.serviceName}
              onChange={(e) => setForm((prev) => ({ ...prev, serviceName: e.target.value }))}
              placeholder={t('aiSettings.serviceNamePlaceholder')}
              className="w-full px-3.5 py-2.5 bg-white text-gray-900 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none text-base sm:text-sm"
            />
          </div>

          {/* Model & Custom Model Toggle */}
          <div>
            <label htmlFor={modelId} className="block text-sm font-medium text-gray-700 mb-1.5">
              {t('aiSettings.modelLabel')}
            </label>
            {form.useCustomModel ? (
              <input
                id={modelId}
                type="text"
                value={form.model}
                onChange={(e) => setForm((prev) => ({ ...prev, model: e.target.value }))}
                placeholder={t('aiSettings.customModelPlaceholder')}
                className="w-full px-3.5 py-2.5 bg-white text-gray-900 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none text-base sm:text-sm font-mono"
              />
            ) : (
              <select
                id={modelId}
                value={
                  PRESET_MODELS.includes(form.model as (typeof PRESET_MODELS)[number])
                    ? form.model
                    : PRESET_MODELS[0]
                }
                onChange={(e) => setForm((prev) => ({ ...prev, model: e.target.value }))}
                className="w-full px-3.5 py-2.5 bg-white text-gray-900 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none text-base sm:text-sm"
              >
                {PRESET_MODELS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            )}
            <label
              htmlFor={customModelCheckId}
              className="mt-2 inline-flex items-center gap-2 text-sm text-gray-700 cursor-pointer select-none"
            >
              <input
                id={customModelCheckId}
                type="checkbox"
                checked={form.useCustomModel}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    useCustomModel: e.target.checked,
                  }))
                }
                className="w-4 h-4 rounded border-gray-300 accent-rose-500 cursor-pointer"
              />
              <span>{t('aiSettings.useCustomModel')}</span>
            </label>
          </div>

          {/* Custom API URL */}
          <div>
            <label htmlFor={apiUrlId} className="block text-sm font-medium text-gray-700 mb-1.5">
              {t('aiSettings.apiUrlLabel')}
            </label>
            <input
              id={apiUrlId}
              type="url"
              value={form.apiUrl}
              onChange={(e) => setForm((prev) => ({ ...prev, apiUrl: e.target.value }))}
              placeholder={t('aiSettings.apiUrlPlaceholder')}
              className="w-full px-3.5 py-2.5 bg-white text-gray-900 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none text-base sm:text-sm font-mono"
            />
            <p className="mt-1.5 text-xs text-gray-500 leading-relaxed">
              {t('aiSettings.apiUrlHint')}
            </p>
            {resolvedEndpoint && (
              <p className="mt-1 text-[11px] font-mono text-indigo-600 break-all">
                {t('aiSettings.resolvedEndpoint', { url: resolvedEndpoint })}
              </p>
            )}
          </div>
        </div>

        <div className="p-4 sm:px-6 border-t border-gray-100 bg-gray-50 pb-safe flex flex-wrap items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={handleReset}
            className="px-3 py-2 text-xs sm:text-sm font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-200/70 rounded-lg transition-colors inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            {t('aiSettings.resetDefaults')}
          </button>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200 rounded-lg transition-colors"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm transition-colors"
            >
              {t('aiSettings.saveSettings')}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
};
