import React, { useState, useEffect, useId } from 'react';
import {
  MapPin,
  Clock,
  DollarSign,
  Pencil,
  X,
  Save,
  Trash2,
  ExternalLink,
  Copy,
  ArrowRightLeft,
} from 'lucide-react';
import type { ItineraryItem } from '../types';
import { TYPE_META } from '../utils/categoryMeta';
import { useI18n } from '../i18n/useI18n';

interface TimelineItemProps {
  item: ItineraryItem;
  dayOptions?: Array<{ day: number; label: string }>;
  currentDay?: number;
  initialEditing?: boolean;
  onUpdate: (item: ItineraryItem) => void;
  onDelete: (itemId: string) => void;
  onDuplicate?: (item: ItineraryItem) => void;
  onMoveToDay?: (itemId: string, targetDay: number) => void;
  isReadOnly?: boolean;
}

const linkify = (text: string) => {
  const urlRegex = /(https?:\/\/[^\s]+|www\.[^\s]+)/g;
  const parts = text.split(urlRegex);

  return parts.map((part, i) => {
    if (part.match(urlRegex)) {
      const href = part.startsWith('www.') ? `https://${part}` : part;
      return (
        <a
          key={i}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-indigo-600 hover:underline hover:text-indigo-800 break-all"
          onClick={(e) => e.stopPropagation()}
        >
          {part}
        </a>
      );
    }
    return part;
  });
};

const safeHref = (url: string): string => {
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
};

export const TimelineItem: React.FC<TimelineItemProps> = ({
  item,
  dayOptions = [],
  currentDay,
  initialEditing = false,
  onUpdate,
  onDelete,
  onDuplicate,
  onMoveToDay,
  isReadOnly = false,
}) => {
  const { t } = useI18n();
  const [isEditing, setIsEditing] = useState(initialEditing);
  const [editForm, setEditForm] = useState<ItineraryItem>(item);
  const [validationError, setValidationError] = useState<string | null>(null);
  const baseId = useId();

  useEffect(() => {
    setEditForm(item);
  }, [item]);

  useEffect(() => {
    if (initialEditing && !isReadOnly) {
      setIsEditing(true);
    }
  }, [initialEditing, isReadOnly]);

  const handleSave = () => {
    const trimmedLocation = editForm.location.trim();
    if (!trimmedLocation) {
      setValidationError(t('item.locationRequired'));
      return;
    }
    setValidationError(null);
    onUpdate({
      ...editForm,
      location: trimmedLocation,
      time: editForm.time || '--:--',
      link: editForm.link?.trim() || undefined,
    });
    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditForm(item);
    setValidationError(null);
    setIsEditing(false);
  };

  const handleChange = (field: keyof ItineraryItem, value: string) => {
    if (field === 'location' && validationError) {
      setValidationError(null);
    }
    setEditForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleFormKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      handleCancel();
    } else if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      handleSave();
    }
  };

  const meta = TYPE_META[item.type] || TYPE_META.other;
  const TypeIcon = meta.Icon;

  if (isEditing) {
    const timeId = `${baseId}-time`;
    const typeId = `${baseId}-type`;
    const costId = `${baseId}-cost`;
    const locationId = `${baseId}-location`;
    const linkId = `${baseId}-link`;
    const notesId = `${baseId}-notes`;
    const isDefaultNewPlaceholder =
      editForm.location === 'New Activity' || editForm.location === '新活動';

    return (
      <li className="relative pl-6 sm:pl-8 pb-6 last:pb-0 group">
        <div className="absolute left-[9px] sm:left-[11px] top-8 bottom-0 w-0.5 bg-gray-200 group-last:hidden" />
        <div className="absolute left-[-2px] sm:left-0 top-1.5 w-6 h-6 rounded-full bg-indigo-100 border-4 border-indigo-200 flex items-center justify-center z-10">
          <div className="w-2.5 h-2.5 rounded-full bg-indigo-600" />
        </div>

        <div
          onKeyDown={handleFormKeyDown}
          className="bg-white rounded-xl p-4 sm:p-5 shadow-lg border-2 border-indigo-500 animate-fadeIn"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
            <div>
              <label htmlFor={timeId} className="block text-xs font-semibold text-gray-600 mb-1">
                {t('item.time')}
              </label>
              <input
                id={timeId}
                type="time"
                value={editForm.time === '--:--' ? '' : editForm.time}
                onChange={(e) => handleChange('time', e.target.value)}
                className="w-full text-base sm:text-sm bg-white text-gray-900 border border-gray-300 rounded-lg px-3 py-2 sm:py-1.5 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
              />
            </div>

            <div>
              <label htmlFor={typeId} className="block text-xs font-semibold text-gray-600 mb-1">
                {t('item.category')}
              </label>
              <select
                id={typeId}
                value={editForm.type}
                onChange={(e) => handleChange('type', e.target.value as ItineraryItem['type'])}
                className="w-full text-base sm:text-sm bg-white text-gray-900 border border-gray-300 rounded-lg px-3 py-2 sm:py-1.5 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
              >
                <option value="activity">{t('category.activity')}</option>
                <option value="food">{t('category.food')}</option>
                <option value="transport">{t('category.transport')}</option>
                <option value="hotel">{t('category.hotel')}</option>
                <option value="other">{t('category.other')}</option>
              </select>
            </div>

            <div>
              <label htmlFor={costId} className="block text-xs font-semibold text-gray-600 mb-1">
                {t('item.cost')}
              </label>
              <input
                id={costId}
                type="text"
                value={editForm.cost || ''}
                onChange={(e) => handleChange('cost', e.target.value)}
                className="w-full text-base sm:text-sm bg-white text-gray-900 border border-gray-300 rounded-lg px-3 py-2 sm:py-1.5 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                placeholder={t('item.costPlaceholder')}
              />
            </div>
          </div>

          <div className="mb-3">
            <label htmlFor={locationId} className="block text-xs font-semibold text-gray-600 mb-1">
              {t('item.location')} <span className="text-red-500">*</span>
            </label>
            <input
              id={locationId}
              type="text"
              autoFocus
              value={isDefaultNewPlaceholder ? '' : editForm.location}
              onChange={(e) => handleChange('location', e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSave();
                }
              }}
              aria-invalid={!!validationError}
              className={`w-full text-base sm:text-sm font-semibold bg-white text-gray-900 border rounded-lg px-3 py-2 sm:py-1.5 focus:ring-2 focus:ring-indigo-500 outline-none ${
                validationError ? 'border-red-400 focus:border-red-500' : 'border-gray-300 focus:border-indigo-500'
              }`}
              placeholder={t('item.locationPlaceholder')}
            />
            {validationError && (
              <p className="mt-1 text-xs text-red-600 font-medium">{validationError}</p>
            )}
          </div>

          <div className="mb-3">
            <label htmlFor={linkId} className="block text-xs font-semibold text-gray-600 mb-1">
              {t('item.link')} <span className="text-gray-400 font-normal">{t('item.optional')}</span>
            </label>
            <input
              id={linkId}
              type="url"
              value={editForm.link || ''}
              onChange={(e) => handleChange('link', e.target.value)}
              className="w-full text-base sm:text-sm bg-white text-gray-900 border border-gray-300 rounded-lg px-3 py-2 sm:py-1.5 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
              placeholder={t('item.linkPlaceholder')}
            />
          </div>

          <div className="mb-4">
            <label htmlFor={notesId} className="block text-xs font-semibold text-gray-600 mb-1">
              {t('item.notes')}
            </label>
            <textarea
              id={notesId}
              value={editForm.notes || ''}
              onChange={(e) => handleChange('notes', e.target.value)}
              rows={3}
              className="w-full text-base sm:text-sm bg-white text-gray-900 border border-gray-300 rounded-lg px-3 py-2 sm:py-1.5 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none resize-y"
              placeholder={t('item.notesPlaceholder')}
            />
          </div>

          <div className="flex flex-wrap justify-between items-center gap-2 pt-3 border-t border-gray-100">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onDelete(item.id)}
                className="px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg flex items-center gap-1.5 transition-colors"
                title={t('item.deleteTitle')}
              >
                <Trash2 className="w-4 h-4" />
                <span className="hidden sm:inline">{t('item.delete')}</span>
              </button>

              {onMoveToDay && dayOptions.length > 1 && (
                <label className="inline-flex items-center gap-1 text-xs text-gray-500 bg-gray-50 border border-gray-200 rounded-lg px-2 py-1.5">
                  <ArrowRightLeft className="w-3.5 h-3.5 text-gray-400" />
                  <span className="sr-only">{t('item.moveToDayAria')}</span>
                  <select
                    aria-label={t('item.moveToDayAria')}
                    value={currentDay}
                    onChange={(e) => {
                      const target = Number(e.target.value);
                      if (target && target !== currentDay) {
                        onMoveToDay(item.id, target);
                        setIsEditing(false);
                      }
                    }}
                    className="bg-transparent text-xs font-medium text-gray-700 focus:outline-none cursor-pointer"
                  >
                    {dayOptions.map((d) => (
                      <option key={d.day} value={d.day}>
                        {d.day === currentDay
                          ? t('item.moveCurrentDay', { day: d.day })
                          : t('item.moveTargetDay', { day: d.day })}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>

            <div className="flex gap-2 sm:gap-3 ml-auto">
              <button
                type="button"
                onClick={handleCancel}
                className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-lg flex items-center gap-1.5 bg-gray-50 border border-gray-200 transition-colors"
              >
                <X className="w-4 h-4" />
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm flex items-center gap-1.5 transition-colors"
              >
                <Save className="w-4 h-4" />
                {t('common.save')}
              </button>
            </div>
          </div>
          <p className="hidden sm:block text-[11px] text-gray-400 mt-2 text-right">
            {t('item.shortcutPrefix')}{' '}
            <kbd className="px-1 py-0.5 bg-gray-100 rounded text-gray-600">Esc</kbd>{' '}
            {t('item.shortcutMiddle')}{' '}
            <kbd className="px-1 py-0.5 bg-gray-100 rounded text-gray-600">⌘/Ctrl + Enter</kbd>{' '}
            {t('item.shortcutSuffix')}
          </p>
        </div>
      </li>
    );
  }

  return (
    <li className="relative pl-6 sm:pl-8 pb-6 last:pb-0 group">
      <div className="absolute left-[9px] sm:left-[11px] top-8 bottom-0 w-0.5 bg-gray-200 group-last:hidden" />

      <div className="absolute left-[-2px] sm:left-0 top-1.5 w-6 h-6 rounded-full bg-white border-4 border-indigo-50 flex items-center justify-center z-10 shadow-xs">
        <div className={`w-2.5 h-2.5 rounded-full ${meta.dotClass}`} />
      </div>

      <div className="bg-white rounded-xl p-4 sm:p-5 shadow-sm border border-gray-200/80 hover:border-indigo-200 hover:shadow-md transition-all relative">
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="font-mono tabular-nums text-sm font-semibold text-gray-700 bg-gray-100 px-2 py-0.5 rounded-md flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-gray-500" aria-hidden="true" />
                {item.time || '--:--'}
              </span>
              <span
                className={`inline-flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-full border font-medium whitespace-nowrap ${meta.badgeClass}`}
              >
                <TypeIcon className="w-3 h-3" aria-hidden="true" />
                {t(meta.labelKey)}
              </span>
              {item.cost && (
                <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200/70 px-2 py-0.5 rounded-full text-xs font-medium">
                  <DollarSign className="w-3 h-3" aria-hidden="true" />
                  {item.cost}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <h4 className="text-base sm:text-lg font-bold text-gray-900 mb-1 break-words">
                {item.location}
              </h4>

              {item.notes && (
                <p className="text-gray-600 text-sm leading-relaxed mb-2 break-words whitespace-pre-wrap">
                  {linkify(item.notes)}
                </p>
              )}

              {item.link && (
                <a
                  href={safeHref(item.link)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-800 bg-indigo-50/70 hover:bg-indigo-100/70 px-2.5 py-1 rounded-md transition-colors mt-1"
                >
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  {t('item.bookingLink')}
                </a>
              )}
            </div>

            <div className="no-print flex flex-wrap sm:flex-nowrap items-center gap-1.5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-gray-100">
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.location)}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t('item.mapAria', { location: item.location })}
                className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg text-xs font-medium bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 hover:text-gray-900 transition-colors"
              >
                <MapPin className="w-3.5 h-3.5 text-rose-500" aria-hidden="true" />
                <span>{t('item.map')}</span>
              </a>

              {!isReadOnly && (
                <>
                  <button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    aria-label={t('item.editAria', { location: item.location })}
                    className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg text-xs font-medium bg-white border border-gray-200 text-gray-700 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t('item.edit')}</span>
                  </button>
                  {onDuplicate && (
                    <button
                      type="button"
                      onClick={() => onDuplicate(item)}
                      aria-label={t('item.duplicateAria', { location: item.location })}
                      title={t('item.duplicateTitle')}
                      className="p-2 sm:p-1.5 rounded-lg text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 border border-transparent hover:border-indigo-100 transition-colors"
                    >
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDelete(item.id)}
                    aria-label={t('item.deleteAria', { location: item.location })}
                    title={t('item.deleteActivityTitle')}
                    className="p-2 sm:p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 border border-transparent hover:border-red-100 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </li>
  );
};
