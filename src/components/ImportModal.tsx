import React, { useState, useMemo, useId } from 'react';
import { X, Upload, FileSpreadsheet, Sparkles } from 'lucide-react';
import { Modal } from './Modal';
import { parseItineraryText } from '../utils/itinerary';
import { useI18n } from '../i18n/useI18n';

interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (data: { text: string; title: string; location: string }) => void;
}

const SAMPLE_TSV = `Date\tTime\tLocation\tType\tNotes\tCost
2025-04-10\t09:00\tSenso-ji Temple\tActivity\tVisit early before tour buses arrive\tFree
2025-04-10\t12:00\tAsakusa Ramen\tFood\tTry the shoyu broth\t¥1200
2025-04-10\t15:00\tTokyo Skytree\tActivity\tBook sunset slot online\t¥2100
2025-04-11\t10:00\tMeiji Jingu Shrine\tActivity\tWalk through the forest path\tFree
2025-04-11\t13:00\tHarajuku & Omotesando\tFood\tCrepes and coffee\t¥1500`;

export const ImportModal: React.FC<ImportModalProps> = ({ isOpen, onClose, onImport }) => {
  const { t } = useI18n();
  const [text, setText] = useState('');
  const [tripTitle, setTripTitle] = useState('');
  const [tripLocation, setTripLocation] = useState('');
  const titleId = useId();
  const tripNameId = useId();
  const locationId = useId();
  const dataId = useId();
  const fileInputId = useId();

  const preview = useMemo(() => {
    if (!text.trim()) return null;
    return parseItineraryText(text);
  }, [text]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setText(reader.result);
        if (!tripTitle) {
          setTripTitle(file.name.replace(/\.(csv|tsv|txt)$/i, ''));
        }
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleImport = () => {
    if (!text.trim() || !preview || preview.itemCount === 0) return;
    onImport({
      text,
      title: tripTitle.trim() || 'Imported Travel Plan',
      location: tripLocation.trim() || 'Custom Destination',
    });
    setText('');
    setTripTitle('');
    setTripLocation('');
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} titleId={titleId} maxWidthClass="sm:max-w-2xl">
      <div className="p-5 sm:p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50 shrink-0">
        <h1 id={titleId} className="text-lg sm:text-xl font-bold text-gray-800 flex items-center gap-2">
          <Upload className="w-5 h-5 text-indigo-600" aria-hidden="true" />
          {t('import.title')}
        </h1>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('import.closeAria')}
          className="p-2 hover:bg-gray-200 rounded-full transition-colors"
        >
          <X className="w-5 h-5 text-gray-500" />
        </button>
      </div>

      <div className="p-4 sm:p-6 flex-1 overflow-y-auto space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor={tripNameId} className="block text-xs font-semibold text-gray-600 mb-1">
              {t('trip.nameLabel')}{' '}
              <span className="text-gray-400 font-normal">{t('item.optional')}</span>
            </label>
            <input
              id={tripNameId}
              type="text"
              value={tripTitle}
              onChange={(e) => setTripTitle(e.target.value)}
              placeholder={t('import.tripNamePlaceholder')}
              className="w-full px-3 py-2 text-base sm:text-sm bg-white border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
            />
          </div>
          <div>
            <label htmlFor={locationId} className="block text-xs font-semibold text-gray-600 mb-1">
              {t('import.destination')}{' '}
              <span className="text-gray-400 font-normal">{t('item.optional')}</span>
            </label>
            <input
              id={locationId}
              type="text"
              value={tripLocation}
              onChange={(e) => setTripLocation(e.target.value)}
              placeholder={t('import.destinationPlaceholder')}
              className="w-full px-3 py-2 text-base sm:text-sm bg-white border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
            />
          </div>
        </div>

        <div className="bg-indigo-50/60 p-3 rounded-xl border border-indigo-100 text-xs text-gray-600 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="font-semibold text-indigo-900 mb-0.5">
              {t('import.instructionsTitle')}
            </p>
            <p className="text-gray-500">{t('import.columnsHint')}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <label
              htmlFor={fileInputId}
              className="cursor-pointer inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-gray-200 hover:border-indigo-300 rounded-lg font-medium text-gray-700 hover:text-indigo-700 transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
              {t('import.chooseFile')}
              <input
                id={fileInputId}
                type="file"
                accept=".csv,.tsv,.txt"
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>
            <button
              type="button"
              onClick={() => {
                setText(SAMPLE_TSV);
                if (!tripTitle) setTripTitle(t('import.sampleTitle'));
                if (!tripLocation) setTripLocation(t('import.sampleLocation'));
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white border border-indigo-200 hover:bg-indigo-50 rounded-lg font-medium text-indigo-700 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              {t('import.trySample')}
            </button>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor={dataId} className="block text-xs font-semibold text-gray-600">
              {t('import.dataLabel')}
            </label>
            {preview && (
              <span
                className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                  preview.itemCount > 0
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-amber-50 text-amber-700'
                }`}
              >
                {preview.itemCount > 0
                  ? t('import.detectedBadge', {
                      days: preview.days.length,
                      dayWord:
                        preview.days.length === 1
                          ? t('trip.daySingular').toLowerCase()
                          : t('trip.dayPlural').toLowerCase(),
                      stops: preview.itemCount,
                    })
                  : t('import.noValidRows')}
              </span>
            )}
          </div>
          <textarea
            id={dataId}
            autoFocus
            className="w-full h-44 sm:h-52 p-3.5 bg-white text-gray-900 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none font-mono text-base sm:text-sm whitespace-pre placeholder-gray-400"
            placeholder={t('import.textareaPlaceholder')}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </div>
      </div>

      <div className="p-4 sm:p-6 border-t border-gray-100 bg-gray-50 pb-safe flex justify-end gap-3 shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2.5 sm:py-2 text-gray-700 hover:bg-gray-200 rounded-xl sm:rounded-lg font-medium transition-colors text-sm flex-1 sm:flex-none"
        >
          {t('common.cancel')}
        </button>
        <button
          type="button"
          disabled={!preview || preview.itemCount === 0}
          onClick={handleImport}
          className="px-6 py-2.5 sm:py-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-300 disabled:shadow-none disabled:cursor-not-allowed text-white rounded-xl sm:rounded-lg font-semibold shadow-lg shadow-indigo-200 transition-all text-sm flex-1 sm:flex-none"
        >
          {t('import.submit')}
        </button>
      </div>
    </Modal>
  );
};
