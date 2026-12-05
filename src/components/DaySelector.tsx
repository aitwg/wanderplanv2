import React, { useEffect, useRef, useState, useCallback } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import type { DayPlan } from '../types';
import { useI18n } from '../i18n/useI18n';

interface DaySelectorProps {
  days: DayPlan[];
  activeDay: number;
  isReadOnly: boolean;
  onSelectDay: (day: number) => void;
  onAddDay: () => void;
}

export const DaySelector: React.FC<DaySelectorProps> = ({
  days,
  activeDay,
  isReadOnly,
  onSelectDay,
  onAddDay,
}) => {
  const { t } = useI18n();
  const scrollRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 2);
    setCanScrollRight(maxScroll > 2 && el.scrollLeft < maxScroll - 2);
  }, []);

  useEffect(() => {
    updateScrollState();
    const el = scrollRef.current;
    if (!el) return;

    const ro = new ResizeObserver(updateScrollState);
    ro.observe(el);
    return () => ro.disconnect();
  }, [days.length, updateScrollState]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth) return;
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && e.deltaY !== 0) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, []);

  useEffect(() => {
    const btn = buttonRefs.current.get(activeDay);
    if (btn) {
      btn.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
    }
  }, [activeDay, days.length]);

  const scrollByAmount = (direction: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    const step = Math.max(220, Math.round(el.clientWidth * 0.65));
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  return (
    <nav aria-label={t('days.navAria')} className="no-print relative mb-6 w-full min-w-0">
      {canScrollLeft && (
        <div className="absolute left-0 top-0 bottom-3 z-10 flex items-center bg-gradient-to-r from-[#f8fafc] via-[#f8fafc]/90 to-transparent pr-3">
          <button
            type="button"
            onClick={() => scrollByAmount(-1)}
            aria-label={t('days.scrollLeftAria')}
            className="w-8 h-8 rounded-full bg-white border border-gray-200 shadow-sm hover:border-indigo-300 hover:text-indigo-600 text-gray-600 flex items-center justify-center transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>
      )}

      <div
        ref={scrollRef}
        onScroll={updateScrollState}
        className="flex overflow-x-auto pb-3 gap-2 sm:gap-3 day-scrollbar snap-x snap-proximity sm:snap-none scroll-smooth w-full min-w-0"
      >
        {days.map((day) => {
          const isSelected = activeDay === day.day;
          const stopCount = day.items?.length || 0;
          return (
            <button
              key={day.day}
              ref={(el) => {
                if (el) buttonRefs.current.set(day.day, el);
                else buttonRefs.current.delete(day.day);
              }}
              type="button"
              onClick={() => onSelectDay(day.day)}
              aria-current={isSelected ? 'page' : undefined}
              title={t('timeline.dayHeader', { day: day.day, title: day.title })}
              className={`snap-center flex-shrink-0 flex flex-col items-center min-w-[92px] sm:min-w-[112px] px-3 py-2.5 rounded-xl border transition-all duration-200 ${
                isSelected
                  ? 'bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-200'
                  : 'bg-white border-gray-200 text-gray-600 hover:border-indigo-300 hover:bg-indigo-50/60'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-medium opacity-90">
                <span>{t('days.dayLabel', { day: day.day })}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                    isSelected ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-500'
                  }`}
                >
                  {stopCount}
                </span>
              </div>
              <span className="text-sm font-bold truncate max-w-[100px] mt-0.5">{day.date}</span>
            </button>
          );
        })}

        {!isReadOnly && (
          <button
            type="button"
            onClick={onAddDay}
            aria-label={t('days.addDayAria')}
            title={t('days.addDay')}
            className="snap-center flex-shrink-0 flex flex-col items-center justify-center min-w-[68px] px-3 py-2 rounded-xl border border-dashed border-gray-300 text-gray-500 hover:border-indigo-400 hover:text-indigo-600 hover:bg-indigo-50 transition-all gap-0.5"
          >
            <Plus className="w-5 h-5" aria-hidden="true" />
            <span className="text-[10px] font-semibold">{t('days.addDay')}</span>
          </button>
        )}
      </div>

      {canScrollRight && (
        <div className="absolute right-0 top-0 bottom-3 z-10 flex items-center bg-gradient-to-l from-[#f8fafc] via-[#f8fafc]/90 to-transparent pl-3">
          <button
            type="button"
            onClick={() => scrollByAmount(1)}
            aria-label={t('days.scrollRightAria')}
            className="w-8 h-8 rounded-full bg-white border border-gray-200 shadow-sm hover:border-indigo-300 hover:text-indigo-600 text-gray-600 flex items-center justify-center transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </nav>
  );
};
