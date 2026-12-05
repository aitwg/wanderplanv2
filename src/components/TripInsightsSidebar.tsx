import React, { useMemo } from 'react';
import {
  Compass,
  Navigation,
  Wallet,
  CalendarDays,
  FileText,
  Printer,
  Clock,
} from 'lucide-react';
import type { DayPlan, Itinerary, ItineraryItem } from '../types';
import {
  buildDayGoogleMapsUrl,
  formatCurrencyTotal,
  summarizeCosts,
} from '../utils/itinerary';
import { TYPE_META } from '../utils/categoryMeta';
import { useI18n } from '../i18n/useI18n';

interface TripInsightsSidebarProps {
  itinerary: Itinerary;
  currentDay: DayPlan;
  onCopyMarkdown: () => void;
  onSelectCategory?: (type: ItineraryItem['type'] | 'all') => void;
  activeCategory?: ItineraryItem['type'] | 'all';
}

const CATEGORY_ORDER: ItineraryItem['type'][] = [
  'activity',
  'food',
  'transport',
  'hotel',
  'other',
];

export const TripInsightsSidebar: React.FC<TripInsightsSidebarProps> = ({
  itinerary,
  currentDay,
  onCopyMarkdown,
  onSelectCategory,
  activeCategory = 'all',
}) => {
  const { t } = useI18n();

  const dayItems = useMemo(
    () => (currentDay.items || []).filter((item): item is ItineraryItem => Boolean(item)),
    [currentDay.items]
  );

  const allItems = useMemo(
    () =>
      (itinerary.days || []).flatMap((d) =>
        (d.items || []).filter((item): item is ItineraryItem => Boolean(item))
      ),
    [itinerary.days]
  );

  const dayTimeSpan = useMemo(() => {
    const validTimes = dayItems
      .map((i) => i.time)
      .filter((time) => /^\d{2}:\d{2}$/.test(time))
      .sort();
    if (validTimes.length === 0) return null;
    if (validTimes.length === 1) return validTimes[0];
    return `${validTimes[0]} – ${validTimes[validTimes.length - 1]}`;
  }, [dayItems]);

  const dayCosts = useMemo(() => summarizeCosts(dayItems), [dayItems]);
  const tripCosts = useMemo(() => summarizeCosts(allItems), [allItems]);
  const dayMapUrl = useMemo(() => buildDayGoogleMapsUrl(dayItems), [dayItems]);

  const categoryCounts = useMemo(() => {
    const counts: Record<ItineraryItem['type'], number> = {
      activity: 0,
      food: 0,
      transport: 0,
      hotel: 0,
      other: 0,
    };
    for (const item of allItems) {
      counts[item.type] = (counts[item.type] || 0) + 1;
    }
    return counts;
  }, [allItems]);

  return (
    <aside aria-label={t('sidebar.aria')} className="space-y-5">
      <section className="bg-white rounded-2xl p-5 shadow-sm border border-gray-200">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-bold text-gray-900 flex items-center gap-2 text-sm uppercase tracking-wider">
            <Compass className="w-4 h-4 text-indigo-600" aria-hidden="true" />
            {t('sidebar.daySnapshot', { day: currentDay.day })}
          </h3>
          <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded-full">
            {dayItems.length === 1
              ? t('sidebar.stopSingular', { count: dayItems.length })
              : t('sidebar.stopPlural', { count: dayItems.length })}
          </span>
        </div>

        <div className="space-y-2.5 text-sm">
          {dayTimeSpan && (
            <div className="flex items-center justify-between text-gray-600">
              <span className="flex items-center gap-1.5 text-gray-500">
                <Clock className="w-4 h-4" aria-hidden="true" />
                {t('sidebar.timeSpan')}
              </span>
              <span className="font-mono font-semibold text-gray-800">{dayTimeSpan}</span>
            </div>
          )}

          <div className="flex items-center justify-between text-gray-600">
            <span className="flex items-center gap-1.5 text-gray-500">
              <Wallet className="w-4 h-4" aria-hidden="true" />
              {t('sidebar.dayEstimate')}
            </span>
            <span className="font-semibold text-gray-900 text-right">
              {dayCosts.length > 0
                ? dayCosts.map((c) => formatCurrencyTotal(c.currency, c.total)).join(' + ')
                : t('sidebar.noPricedItems')}
            </span>
          </div>
        </div>

        {dayMapUrl && (
          <a
            href={dayMapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="no-print mt-4 w-full py-2.5 px-3 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold text-xs rounded-xl flex items-center justify-center gap-2 transition-colors border border-indigo-100"
          >
            <Navigation className="w-4 h-4" aria-hidden="true" />
            {dayItems.length > 1
              ? t('sidebar.openDayRoute', { day: currentDay.day })
              : t('sidebar.viewStopMap')}
          </a>
        )}
      </section>

      <section className="bg-white rounded-2xl p-5 shadow-sm border border-gray-200">
        <h3 className="font-bold text-gray-900 flex items-center gap-2 text-sm uppercase tracking-wider mb-4">
          <CalendarDays className="w-4 h-4 text-indigo-600" aria-hidden="true" />
          {t('sidebar.tripSummary')}
        </h3>

        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
            <div className="text-xs text-gray-500 font-medium">{t('sidebar.totalStops')}</div>
            <div className="text-xl font-bold text-gray-900 mt-0.5 tabular-nums">
              {allItems.length}
            </div>
          </div>
          <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
            <div className="text-xs text-gray-500 font-medium">{t('sidebar.estTotal')}</div>
            <div
              className="text-base font-bold text-emerald-700 mt-1 truncate"
              title={
                tripCosts.length > 0
                  ? tripCosts.map((c) => formatCurrencyTotal(c.currency, c.total)).join(' + ')
                  : '—'
              }
            >
              {tripCosts.length > 0
                ? tripCosts.map((c) => formatCurrencyTotal(c.currency, c.total)).join(' + ')
                : '—'}
            </div>
          </div>
        </div>

        {allItems.length > 0 && (
          <div>
            <div className="flex h-2 w-full rounded-full overflow-hidden bg-gray-100 mb-3">
              {CATEGORY_ORDER.map((type) => {
                const count = categoryCounts[type];
                if (!count) return null;
                const pct = (count / allItems.length) * 100;
                return (
                  <div
                    key={type}
                    style={{ width: `${pct}%` }}
                    className={TYPE_META[type].dotClass}
                    title={`${t(TYPE_META[type].labelKey)}: ${count}`}
                  />
                );
              })}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CATEGORY_ORDER.map((type) => {
                const count = categoryCounts[type];
                if (!count) return null;
                const meta = TYPE_META[type];
                const isSelected = activeCategory === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => onSelectCategory?.(isSelected ? 'all' : type)}
                    aria-pressed={isSelected}
                    className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border transition-all ${
                      isSelected
                        ? 'ring-2 ring-indigo-500 ring-offset-1 font-semibold ' + meta.badgeClass
                        : meta.badgeClass + ' hover:opacity-85'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${meta.dotClass}`} />
                    {t(meta.labelKey)}
                    <span className="font-bold tabular-nums">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      <section className="no-print bg-white rounded-2xl p-4 shadow-sm border border-gray-200 flex gap-2">
        <button
          type="button"
          onClick={onCopyMarkdown}
          className="flex-1 py-2 px-3 text-xs font-semibold text-gray-700 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-xl flex items-center justify-center gap-1.5 transition-colors"
        >
          <FileText className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />
          {t('sidebar.copyMarkdown')}
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="flex-1 py-2 px-3 text-xs font-semibold text-gray-700 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-xl flex items-center justify-center gap-1.5 transition-colors"
        >
          <Printer className="w-3.5 h-3.5 text-gray-600" aria-hidden="true" />
          {t('sidebar.printPdf')}
        </button>
      </section>
    </aside>
  );
};
