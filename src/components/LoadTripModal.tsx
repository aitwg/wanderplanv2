import React, { useEffect, useState, useId, useMemo, useCallback } from 'react';
import {
  X,
  FolderOpen,
  Calendar,
  MapPin,
  Trash2,
  Loader2,
  AlertCircle,
  Search,
  Check,
} from 'lucide-react';
import { supabase } from '../services/supabase';
import type { SavedTrip } from '../types';
import { Modal } from './Modal';
import type { ToastType } from './Toast';
import { useI18n } from '../i18n/useI18n';

interface LoadTripModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  currentTripId?: string | null;
  onSelectTrip: (trip: SavedTrip) => void;
  onTripDeleted?: (tripId: string) => void;
  onNotify?: (message: string, type: ToastType) => void;
}

export const LoadTripModal: React.FC<LoadTripModalProps> = ({
  isOpen,
  onClose,
  userId,
  currentTripId,
  onSelectTrip,
  onTripDeleted,
  onNotify,
}) => {
  const { t, locale } = useI18n();
  const [trips, setTrips] = useState<SavedTrip[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const titleId = useId();
  const searchId = useId();

  const fetchTrips = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error } = await supabase
      .from('trips')
      .select('*')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false });

    if (error) {
      console.error('Error fetching trips:', error.message || error);
      setError(error.message || t('load.failedFetch'));
    } else {
      setTrips(data || []);
    }
    setLoading(false);
  }, [userId, t]);

  useEffect(() => {
    if (isOpen && userId) {
      setConfirmDeleteId(null);
      setSearchQuery('');
      fetchTrips();
    }
  }, [isOpen, userId, fetchTrips]);

  const handleDelete = async (tripId: string) => {
    setDeletingId(tripId);
    try {
      const { error } = await supabase.from('trips').delete().eq('id', tripId);

      if (error) {
        throw error;
      }
      setTrips((prev) => prev.filter((tr) => tr.id !== tripId));
      setConfirmDeleteId(null);
      onTripDeleted?.(tripId);
      onNotify?.(t('load.deletedToast'), 'info');
    } catch (err: unknown) {
      console.error('Delete failed:', err);
      const msg = err instanceof Error ? err.message : 'Unknown error';
      onNotify?.(t('load.deleteFailed', { error: msg }), 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const filteredTrips = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return trips;
    return trips.filter(
      (tr) =>
        (tr.title || '').toLowerCase().includes(q) ||
        (tr.location || '').toLowerCase().includes(q)
    );
  }, [trips, searchQuery]);

  return (
    <Modal isOpen={isOpen} onClose={onClose} titleId={titleId} maxWidthClass="sm:max-w-2xl">
      <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50 shrink-0">
        <h1 id={titleId} className="text-xl font-bold text-gray-800 flex items-center gap-2">
          <FolderOpen className="w-5 h-5 text-indigo-600" aria-hidden="true" />
          {t('load.title')}
        </h1>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('load.closeAria')}
          className="p-2 hover:bg-gray-200 rounded-full transition-colors"
        >
          <X className="w-5 h-5 text-gray-500" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6 pb-safe">
        {!loading && !error && trips.length > 2 && (
          <div className="mb-4 relative">
            <label htmlFor={searchId} className="sr-only">
              {t('load.searchAria')}
            </label>
            <Search
              className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              id={searchId}
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('load.searchPlaceholder')}
              className="w-full pl-9 pr-3 py-2 text-sm bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>
        )}

        {error ? (
          <div className="flex flex-col items-center justify-center h-40 text-red-600 gap-3 text-center p-4 bg-red-50 rounded-xl border border-red-100">
            <AlertCircle className="w-8 h-8" aria-hidden="true" />
            <div>
              <p className="font-semibold">{t('load.unableTitle')}</p>
              <p className="text-sm opacity-80">{error}</p>
            </div>
            <button
              type="button"
              onClick={fetchTrips}
              className="mt-1 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-600 hover:text-indigo-800 bg-white rounded-lg border border-indigo-100"
            >
              {t('load.tryAgain')}
            </button>
          </div>
        ) : loading ? (
          <div className="flex flex-col items-center justify-center h-40 text-gray-500 gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
            <p className="text-sm">{t('load.loading')}</p>
          </div>
        ) : trips.length === 0 ? (
          <div className="text-center py-10 text-gray-500">
            <p className="font-medium text-gray-700 mb-1">{t('load.emptyTitle')}</p>
            <p className="text-sm">{t('load.emptyDesc')}</p>
          </div>
        ) : filteredTrips.length === 0 ? (
          <div className="text-center py-8 text-gray-500 text-sm">
            {t('load.noSearchMatches', { query: searchQuery })}
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-3 pb-4 sm:pb-0">
            {filteredTrips.map((trip) => {
              let dateStr = t('load.unknownDate');
              try {
                if (trip.updated_at) {
                  dateStr = new Date(trip.updated_at).toLocaleDateString(locale);
                }
              } catch {
                // Keep fallback
              }

              const dayCount = trip.itinerary_data?.days?.length || 0;
              const isCurrent = currentTripId === trip.id;
              const isConfirming = confirmDeleteId === trip.id;
              const displayTitle = trip.title || t('load.untitled');

              return (
                <li
                  key={trip.id}
                  className={`group bg-white border rounded-xl hover:border-indigo-400 hover:shadow-md transition-all flex items-stretch overflow-hidden ${
                    isCurrent ? 'border-indigo-300 bg-indigo-50/20' : 'border-gray-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectTrip(trip)}
                    className="flex-1 text-left p-4 min-w-0 focus:outline-none active:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <h2 className="font-bold text-gray-900 truncate group-hover:text-indigo-600 transition-colors text-base sm:text-lg">
                        {displayTitle}
                      </h2>
                      {isCurrent && (
                        <span className="shrink-0 inline-flex items-center gap-1 text-[11px] font-semibold bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full">
                          <Check className="w-3 h-3" />
                          {t('load.openBadge')}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500 mt-1">
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3" aria-hidden="true" />
                        {trip.location || t('trip.unknownLocation')}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" aria-hidden="true" />
                        {t('load.metaUpdated', {
                          count: dayCount,
                          dayWord:
                            dayCount === 1
                              ? t('trip.daySingular').toLowerCase()
                              : t('trip.dayPlural').toLowerCase(),
                          date: dateStr,
                        })}
                      </span>
                    </div>
                  </button>

                  <div className="flex items-center pr-2.5 border-l border-gray-100">
                    {isConfirming ? (
                      <div className="flex items-center gap-1 px-1">
                        <button
                          type="button"
                          onClick={() => handleDelete(trip.id)}
                          disabled={deletingId === trip.id}
                          className="px-2.5 py-1.5 text-xs font-semibold bg-red-600 text-white hover:bg-red-700 rounded-lg transition-colors"
                        >
                          {deletingId === trip.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            t('common.delete')
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                        >
                          {t('common.cancel')}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(trip.id)}
                        aria-label={t('load.deleteTripAria', { title: displayTitle })}
                        className="p-2.5 m-1 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                        title={t('load.deleteTripTitle')}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Modal>
  );
};
