import React, { useState, useEffect, useId } from 'react';
import {
  X,
  Sparkles,
  Settings,
  Loader2,
  AlertCircle,
  Calendar,
  Clock,
  RefreshCw,
  Check,
} from 'lucide-react';
import { Modal } from './Modal';
import { useI18n } from '../i18n/useI18n';
import {
  generateTripWithAI,
  type AISettings,
} from '../services/openaiCompatible';
import type { DayPlan, ItineraryItem } from '../types';
import { TYPE_META } from '../utils/categoryMeta';

interface AIPlannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenSettings: () => void;
  aiSettings: AISettings;
  currentLocation: string;
  currentDayNumber: number;
  currentDayTitle: string;
  currentDayItems: ItineraryItem[];
  onApplyFullTrip: (payload: { title: string; location: string; days: DayPlan[] }) => void;
  onApplySingleDay: (payload: {
    dayTitle?: string;
    items: ItineraryItem[];
    replace: boolean;
  }) => void;
}

export const AIPlannerModal: React.FC<AIPlannerModalProps> = ({
  isOpen,
  onClose,
  onOpenSettings,
  aiSettings,
  currentLocation,
  currentDayNumber,
  currentDayTitle,
  currentDayItems,
  onApplyFullTrip,
  onApplySingleDay,
}) => {
  const { t, locale } = useI18n();
  const [mode, setMode] = useState<'full-trip' | 'single-day'>('full-trip');
  const [destination, setDestination] = useState(currentLocation);
  const [daysInput, setDaysInput] = useState('4');
  const [startDate, setStartDate] = useState('');
  const [preferences, setPreferences] = useState('');
  const [replaceDay, setReplaceDay] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [streamChars, setStreamChars] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<Awaited<ReturnType<typeof generateTripWithAI>> | null>(
    null
  );

  const titleId = useId();
  const destId = useId();
  const daysId = useId();
  const dateId = useId();
  const prefId = useId();

  useEffect(() => {
    if (isOpen) {
      setDestination(currentLocation);
      setError(null);
      setPreview(null);
      setGenerating(false);
      setStreamChars(0);
    }
  }, [isOpen, currentLocation]);

  const hasApiKey = Boolean(aiSettings.apiKey.trim());

  const quickChips = [
    t('aiPlanner.chipFood'),
    t('aiPlanner.chipRelaxed'),
    t('aiPlanner.chipCulture'),
    t('aiPlanner.chipFamily'),
    t('aiPlanner.chipBudget'),
  ];

  const appendChip = (chip: string) => {
    setPreferences((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return chip;
      if (trimmed.includes(chip)) return trimmed;
      return `${trimmed}, ${chip}`;
    });
  };

  const handleGenerate = async () => {
    if (!hasApiKey) {
      onClose();
      onOpenSettings();
      return;
    }

    if (!destination.trim()) {
      setError(t('aiPlanner.destinationRequired'));
      return;
    }

    const parsedDays = Math.min(14, Math.max(1, Number.parseInt(daysInput, 10) || 1));
    setDaysInput(String(parsedDays));

    setGenerating(true);
    setStreamChars(0);
    setError(null);
    setPreview(null);

    try {
      const result = await generateTripWithAI(aiSettings, {
        mode,
        destination: destination.trim(),
        daysCount: parsedDays,
        startDate,
        preferences: preferences.trim(),
        locale,
        currentDayNumber,
        currentDayTitle,
        existingDayItems: replaceDay ? [] : currentDayItems,
        onProgress: (chars) => setStreamChars(chars),
      });
      setPreview(result);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
    } finally {
      setGenerating(false);
    }
  };

  const handleApply = () => {
    if (!preview) return;
    if (preview.mode === 'full-trip') {
      onApplyFullTrip({
        title: preview.title,
        location: preview.location,
        days: preview.days,
      });
    } else {
      onApplySingleDay({
        dayTitle: preview.dayTitle,
        items: preview.items,
        replace: replaceDay,
      });
    }
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} titleId={titleId} maxWidthClass="sm:max-w-2xl">
      <div className="px-5 sm:px-6 py-4 border-b border-gray-100 flex items-center justify-between gap-2 bg-gradient-to-r from-indigo-50 to-purple-50 shrink-0">
        <div className="min-w-0">
          <h1 id={titleId} className="text-lg sm:text-xl font-bold text-gray-900 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-indigo-600 shrink-0" aria-hidden="true" />
            <span className="truncate">{t('aiPlanner.title')}</span>
          </h1>
          <p className="text-xs text-gray-500 mt-0.5 truncate">
            {aiSettings.serviceName} · <span className="font-mono">{aiSettings.model}</span>
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSettings();
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-gray-700 bg-white hover:bg-gray-100 border border-gray-200 rounded-lg transition-colors"
          >
            <Settings className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />
            <span>{t('aiPlanner.configureBtn')}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('aiPlanner.closeAria')}
            className="p-2 hover:bg-white/70 rounded-full transition-colors text-gray-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5">
        {!hasApiKey && (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-amber-900 font-medium">{t('aiPlanner.noKeyBanner')}</p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
              className="shrink-0 px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg transition-colors"
            >
              {t('aiPlanner.goToSettings')}
            </button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span className="break-words">{error}</span>
          </div>
        )}

        {!preview ? (
          <>
            {/* Mode Switcher */}
            <div className="grid grid-cols-2 gap-2 p-1 bg-gray-100 rounded-xl">
              <button
                type="button"
                onClick={() => setMode('full-trip')}
                className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
                  mode === 'full-trip'
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {t('aiPlanner.modeFullTrip')}
              </button>
              <button
                type="button"
                onClick={() => setMode('single-day')}
                className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
                  mode === 'single-day'
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {t('aiPlanner.modeSingleDay', { day: currentDayNumber })}
              </button>
            </div>

            {/* Destination */}
            <div>
              <label htmlFor={destId} className="block text-xs font-semibold text-gray-600 mb-1">
                {t('aiPlanner.destinationLabel')} <span className="text-red-500">*</span>
              </label>
              <input
                id={destId}
                type="text"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder={t('aiPlanner.destinationPlaceholder')}
                className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none text-base sm:text-sm"
              />
            </div>

            {mode === 'full-trip' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor={daysId} className="block text-xs font-semibold text-gray-600 mb-1">
                    {t('aiPlanner.daysCountLabel')} (1–14)
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const cur = Number.parseInt(daysInput, 10) || 1;
                        setDaysInput(String(Math.max(1, cur - 1)));
                      }}
                      aria-label={t('aiPlanner.decreaseDaysAria')}
                      className="w-10 h-10 shrink-0 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 font-bold text-base flex items-center justify-center transition-colors"
                    >
                      −
                    </button>
                    <input
                      id={daysId}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={2}
                      value={daysInput}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/[^\d]/g, '');
                        setDaysInput(digits);
                      }}
                      onBlur={() => {
                        const clamped = Math.min(
                          14,
                          Math.max(1, Number.parseInt(daysInput, 10) || 1)
                        );
                        setDaysInput(String(clamped));
                      }}
                      className="w-full px-3.5 py-2 bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-base sm:text-sm text-center font-semibold tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const cur = Number.parseInt(daysInput, 10) || 0;
                        setDaysInput(String(Math.min(14, Math.max(1, cur + 1))));
                      }}
                      aria-label={t('aiPlanner.increaseDaysAria')}
                      className="w-10 h-10 shrink-0 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 font-bold text-base flex items-center justify-center transition-colors"
                    >
                      +
                    </button>
                  </div>
                </div>
                <div>
                  <label htmlFor={dateId} className="block text-xs font-semibold text-gray-600 mb-1">
                    {t('aiPlanner.startDateLabel')}
                  </label>
                  <input
                    id={dateId}
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3.5 py-2 bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-base sm:text-sm"
                  />
                </div>
              </div>
            ) : (
              <div>
                <p className="block text-xs font-semibold text-gray-600 mb-1.5">
                  {t('aiPlanner.dayActionLabel', { day: currentDayNumber })}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setReplaceDay(false)}
                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold border transition-colors ${
                      !replaceDay
                        ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                        : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    {t('aiPlanner.dayActionAppend', { day: currentDayNumber })}
                  </button>
                  <button
                    type="button"
                    onClick={() => setReplaceDay(true)}
                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold border transition-colors ${
                      replaceDay
                        ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                        : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    {t('aiPlanner.dayActionReplace', { day: currentDayNumber })}
                  </button>
                </div>
              </div>
            )}

            {/* Preferences */}
            <div>
              <label htmlFor={prefId} className="block text-xs font-semibold text-gray-600 mb-1">
                {t('aiPlanner.preferencesLabel')}
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {quickChips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => appendChip(chip)}
                    className="px-2.5 py-1 text-xs font-medium bg-indigo-50/70 hover:bg-indigo-100 text-indigo-700 rounded-full border border-indigo-100 transition-colors"
                  >
                    + {chip}
                  </button>
                ))}
              </div>
              <textarea
                id={prefId}
                rows={3}
                value={preferences}
                onChange={(e) => setPreferences(e.target.value)}
                placeholder={t('aiPlanner.preferencesPlaceholder')}
                className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-base sm:text-sm resize-y"
              />
            </div>
          </>
        ) : (
          /* Generated Itinerary Preview */
          <div className="space-y-4 animate-fadeIn">
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-emerald-900 text-sm sm:text-base flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-emerald-600" />
                  {t('aiPlanner.previewHeader')}
                </h2>
                <p className="text-xs text-emerald-700 mt-0.5">
                  {preview.mode === 'full-trip'
                    ? `${preview.title} · ${t('aiPlanner.previewFullMeta', {
                        days: preview.days.length,
                        stops: preview.days.reduce((sum, d) => sum + d.items.length, 0),
                      })}`
                    : t('aiPlanner.previewDayMeta', {
                        day: currentDayNumber,
                        stops: preview.items.length,
                      })}
                </p>
              </div>
            </div>

            <div className="space-y-3 max-h-[42vh] overflow-y-auto pr-1">
              {preview.mode === 'full-trip' ? (
                preview.days.map((d) => (
                  <div key={d.day} className="p-3.5 rounded-xl border border-gray-200 bg-gray-50/60">
                    <div className="font-bold text-sm text-gray-900 flex items-center gap-2 mb-2">
                      <Calendar className="w-4 h-4 text-indigo-600" />
                      <span>
                        {t('timeline.dayHeader', { day: d.day, title: d.title })} ({d.date})
                      </span>
                    </div>
                    <ul className="space-y-1.5">
                      {d.items.map((item) => (
                        <li key={item.id} className="text-xs text-gray-700 flex items-start gap-2">
                          <span className="font-mono font-semibold text-gray-500 shrink-0">
                            {item.time}
                          </span>
                          <span className="font-semibold text-gray-900">{item.location}</span>
                          <span className="text-gray-400">
                            · {t(TYPE_META[item.type].labelKey)}
                          </span>
                          {item.cost && <span className="text-emerald-700">({item.cost})</span>}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))
              ) : (
                <div className="p-3.5 rounded-xl border border-gray-200 bg-gray-50/60">
                  {preview.dayTitle && (
                    <div className="font-bold text-sm text-gray-900 mb-2">{preview.dayTitle}</div>
                  )}
                  <ul className="space-y-2">
                    {preview.items.map((item) => (
                      <li key={item.id} className="text-xs text-gray-700 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <Clock className="w-3.5 h-3.5 text-gray-400" />
                          <span className="font-mono font-semibold">{item.time}</span>
                          <span className="font-bold text-gray-900">{item.location}</span>
                          {item.cost && (
                            <span className="text-emerald-700 font-medium">({item.cost})</span>
                          )}
                        </div>
                        {item.notes && <p className="text-gray-500 pl-5">{item.notes}</p>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="p-4 sm:px-6 border-t border-gray-100 bg-gray-50 pb-safe flex flex-wrap justify-end gap-2.5 shrink-0">
        {!preview ? (
          <>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 sm:py-2 text-sm font-medium text-gray-700 hover:bg-gray-200 rounded-xl sm:rounded-lg transition-colors"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={handleGenerate}
              disabled={generating}
              className="px-5 py-2.5 sm:py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold rounded-xl sm:rounded-lg shadow-sm flex items-center gap-2 transition-colors"
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>
                    {streamChars > 0
                      ? t('aiPlanner.generatingProgress', { chars: streamChars })
                      : t('aiPlanner.generating')}
                  </span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>{t('aiPlanner.generateBtn')}</span>
                </>
              )}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setPreview(null)}
              className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200 rounded-lg inline-flex items-center gap-1.5 transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              {t('aiPlanner.regenerate')}
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg shadow-sm inline-flex items-center gap-1.5 transition-colors"
            >
              <Check className="w-4 h-4" />
              {preview.mode === 'full-trip'
                ? t('aiPlanner.applyFullTrip')
                : t('aiPlanner.applySingleDay', { day: currentDayNumber })}
            </button>
          </>
        )}
      </div>
    </Modal>
  );
};
