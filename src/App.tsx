import React, { useState, useEffect, useMemo, useRef, useCallback, useId } from 'react';
import { INITIAL_ITINERARY } from './constants';
import type { Itinerary, ItineraryItem, SavedTrip } from './types';
import { TimelineItem } from './components/TimelineItem';
import { TYPE_META } from './utils/categoryMeta';
import { ImportModal } from './components/ImportModal';
import { AuthModal } from './components/AuthModal';
import { LoadTripModal } from './components/LoadTripModal';
import { ShareModal } from './components/ShareModal';
import { TripInsightsSidebar } from './components/TripInsightsSidebar';
import { DaySelector } from './components/DaySelector';
import { ConfirmDialog } from './components/ConfirmDialog';
import { AISettingsModal } from './components/AISettingsModal';
import { AIPlannerModal } from './components/AIPlannerModal';
import { ToastContainer, type ToastItem, type ToastType } from './components/Toast';
import {
  Calendar,
  Map as MapIcon,
  Share2,
  Upload,
  Plane,
  Pencil,
  Check,
  Save,
  FolderOpen,
  LogOut,
  User,
  Plus,
  PlusCircle,
  Trash2,
  Eye,
  Search,
  CopyPlus,
  Loader2,
  Sparkles,
  X,
  Languages,
  Settings,
} from 'lucide-react';
import { supabase } from './services/supabase';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import {
  exportItineraryAsMarkdown,
  parseItineraryText,
  suggestNextDate,
} from './utils/itinerary';
import {
  loadAISettings,
  saveAISettings,
  type AISettings,
} from './services/openaiCompatible';
import { useI18n } from './i18n/useI18n';

const DRAFT_STORAGE_KEY = 'wanderplan_draft_v1';
const PENDING_ACTION_STORAGE_KEY = 'wanderplan_pending_action';

interface DraftPayload {
  itinerary: Itinerary;
  tripLocation: string;
  currentTripId: string | null;
  savedSnapshot: string;
}

const createSnapshot = (itinerary: Itinerary, location: string) =>
  JSON.stringify({
    title: itinerary.title,
    location,
    days: itinerary.days,
  });

const INITIAL_SNAPSHOT = createSnapshot(INITIAL_ITINERARY, 'Kyoto & Osaka');

function loadInitialDraft(): DraftPayload | null {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('share')) return null;

    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DraftPayload>;
    if (parsed.itinerary && Array.isArray(parsed.itinerary.days) && parsed.itinerary.days.length > 0) {
      return {
        itinerary: parsed.itinerary,
        tripLocation: parsed.tripLocation ?? 'Kyoto & Osaka',
        currentTripId: parsed.currentTripId ?? null,
        savedSnapshot: parsed.savedSnapshot ?? INITIAL_SNAPSHOT,
      };
    }
  } catch {
    // Ignore corrupted draft
  }
  return null;
}

export default function App() {
  const { locale, toggleLocale, t } = useI18n();
  const initialDraft = useMemo(() => loadInitialDraft(), []);

  const [itinerary, setItinerary] = useState<Itinerary>(
    () => initialDraft?.itinerary ?? INITIAL_ITINERARY
  );
  const [tripLocation, setTripLocation] = useState<string>(
    () => initialDraft?.tripLocation ?? 'Kyoto & Osaka'
  );
  const [activeDay, setActiveDay] = useState<number>(1);
  const [currentTripId, setCurrentTripId] = useState<string | null>(
    () => initialDraft?.currentTripId ?? null
  );
  const [savedSnapshot, setSavedSnapshot] = useState<string>(
    () => initialDraft?.savedSnapshot ?? INITIAL_SNAPSHOT
  );

  // App Modes & Loading
  const [isReadOnly, setIsReadOnly] = useState(false);
  const [isLoadingShared, setIsLoadingShared] = useState(() =>
    Boolean(new URLSearchParams(window.location.search).get('share'))
  );
  const [isSaving, setIsSaving] = useState(false);

  // Modals
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isLoadModalOpen, setIsLoadModalOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isAISettingsOpen, setIsAISettingsOpen] = useState(false);
  const [isAIPlannerOpen, setIsAIPlannerOpen] = useState(false);

  // AI Settings
  const [aiSettings, setAISettings] = useState<AISettings>(() => loadAISettings());

  // Confirmation Dialog
  const [confirmState, setConfirmState] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmLabel: string;
    variant: 'danger' | 'primary';
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    confirmLabel: 'Confirm',
    variant: 'primary',
    onConfirm: () => {},
  });

  // Toasts
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Day & Trip Editing States
  const [isEditingDay, setIsEditingDay] = useState(false);
  const [editDayTitle, setEditDayTitle] = useState('');
  const [editDayDate, setEditDayDate] = useState('');
  const [isEditingInfo, setIsEditingInfo] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editingNewItemId, setEditingNewItemId] = useState<string | null>(null);

  // Timeline Filtering
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ItineraryItem['type'] | 'all'>('all');

  // Auth & Action States
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [pendingAction, setPendingAction] = useState<'load' | 'save' | 'share' | null>(null);

  // Accessibility IDs
  const tripTitleInputId = useId();
  const tripLocInputId = useId();
  const dayDateInputId = useId();
  const dayTitleInputId = useId();
  const timelineSearchId = useId();

  // Refs for auth subscription stability & OAuth navigation
  const isReadOnlyRef = useRef(isReadOnly);
  const currentTripIdRef = useRef(currentTripId);
  const suppressBeforeUnloadRef = useRef(false);
  isReadOnlyRef.current = isReadOnly;
  currentTripIdRef.current = currentTripId;

  const tRef = useRef(t);
  tRef.current = t;

  const notify = useCallback(
    (
      message: string,
      type: ToastType = 'info',
      options?: { actionLabel?: string; onAction?: () => void; durationMs?: number }
    ) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, type, ...options }]);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((toastItem) => toastItem.id !== id));
  }, []);

  const currentSnapshot = useMemo(
    () => createSnapshot(itinerary, tripLocation),
    [itinerary, tripLocation]
  );
  const isDirty = currentSnapshot !== savedSnapshot;

  const currentDay = useMemo(() => {
    if (!itinerary || !itinerary.days || itinerary.days.length === 0) return undefined;
    return itinerary.days.find((d) => d.day === activeDay) || itinerary.days[0];
  }, [itinerary, activeDay]);

  const dayOptions = useMemo(
    () =>
      (itinerary.days || []).map((d) => ({
        day: d.day,
        label: t('timeline.dayHeader', { day: d.day, title: d.title }),
      })),
    [itinerary.days, t]
  );

  const filteredDayItems = useMemo(() => {
    if (!currentDay) return [];
    const items = (currentDay.items || []).filter((item): item is ItineraryItem => item !== null);
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const matchesCategory = categoryFilter === 'all' || item.type === categoryFilter;
      const matchesQuery =
        !q ||
        item.location.toLowerCase().includes(q) ||
        (item.notes || '').toLowerCase().includes(q) ||
        (item.cost || '').toLowerCase().includes(q);
      return matchesCategory && matchesQuery;
    });
  }, [currentDay, searchQuery, categoryFilter]);

  useEffect(() => {
    document.title = itinerary?.title ? `${itinerary.title} | WanderPlan` : 'WanderPlan';
  }, [itinerary?.title]);

  useEffect(() => {
    if (isReadOnly || isLoadingShared) return;
    try {
      const payload: DraftPayload = {
        itinerary,
        tripLocation,
        currentTripId,
        savedSnapshot,
      };
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [itinerary, tripLocation, currentTripId, savedSnapshot, isReadOnly, isLoadingShared]);

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (suppressBeforeUnloadRef.current) return;
      if (isDirty && !isReadOnly) {
        e.preventDefault();
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty, isReadOnly]);

  const applyLoadedTrip = useCallback((trip: SavedTrip, readOnly: boolean) => {
    const loadedItinerary = trip.itinerary_data || { title: 'Untitled', days: [] };
    const loc = trip.location || '';
    setItinerary(loadedItinerary);
    setTripLocation(loc);
    setCurrentTripId(trip.id);
    setSavedSnapshot(createSnapshot(loadedItinerary, loc));
    setIsLoadModalOpen(false);
    setIsReadOnly(readOnly);
    setIsEditingDay(false);
    setIsEditingInfo(false);
    setEditingNewItemId(null);
    setSearchQuery('');
    setCategoryFilter('all');
    setActiveDay(1);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const shareId = params.get('share');
    if (!shareId) return;

    const loadSharedTrip = async () => {
      setIsLoadingShared(true);
      try {
        const { data, error } = await supabase
          .from('trips')
          .select('*')
          .eq('id', shareId)
          .single();

        if (error) throw error;
        if (data) {
          applyLoadedTrip(data as SavedTrip, true);
        }
      } catch (err) {
        console.error('Error loading shared trip:', err);
        notify(tRef.current('toast.sharedLoadError'), 'error');
        window.history.replaceState({}, '', window.location.pathname);
      } finally {
        setIsLoadingShared(false);
      }
    };

    loadSharedTrip();
  }, [applyLoadedTrip, notify]);

  const executeSaveTrip = useCallback(
    async (currentUser: SupabaseUser, openShareAfter = false) => {
      setIsSaving(true);
      try {
        const tripData = {
          user_id: currentUser.id,
          title: itinerary.title,
          location: tripLocation,
          itinerary_data: itinerary,
          updated_at: new Date().toISOString(),
        };

        const result = currentTripId
          ? await supabase.from('trips').update(tripData).eq('id', currentTripId)
          : await supabase.from('trips').insert(tripData).select();

        const { data, error } = result;

        if (error) {
          console.error('Error saving trip:', error);
          notify(tRef.current('toast.saveFailed', { error: error.message }), 'error');
        } else {
          if (!currentTripId && data && data.length > 0) {
            setCurrentTripId(data[0].id);
          }
          setSavedSnapshot(createSnapshot(itinerary, tripLocation));
          notify(tRef.current('toast.tripSaved'), 'success');
          if (openShareAfter) {
            setIsShareModalOpen(true);
          }
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        notify(tRef.current('toast.unexpectedError', { error: msg }), 'error');
      } finally {
        setIsSaving(false);
      }
    },
    [currentTripId, itinerary, notify, tripLocation]
  );

  const executeSaveTripRef = useRef(executeSaveTrip);
  executeSaveTripRef.current = executeSaveTrip;

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const authErrorDesc =
      searchParams.get('error_description') ||
      hashParams.get('error_description') ||
      searchParams.get('error') ||
      hashParams.get('error');

    if (authErrorDesc) {
      notify(tRef.current('toast.signInFailed', { error: authErrorDesc }), 'error');
      searchParams.delete('error');
      searchParams.delete('error_description');
      const cleanQuery = searchParams.toString();
      window.history.replaceState(
        {},
        '',
        `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ''}`
      );
    }

    const checkIfOwner = async (userId: string, tripId: string) => {
      const { data } = await supabase.from('trips').select('user_id').eq('id', tripId).single();
      if (data && data.user_id === userId) {
        setIsReadOnly(false);
      }
    };

    const consumePendingAction = async (signedInUser: SupabaseUser) => {
      let action: string | null = null;
      try {
        action = sessionStorage.getItem(PENDING_ACTION_STORAGE_KEY);
        if (action) sessionStorage.removeItem(PENDING_ACTION_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
      if (!action) return;

      if (action === 'load') {
        setIsLoadModalOpen(true);
      } else if (action === 'save') {
        await executeSaveTripRef.current(signedInUser, false);
      } else if (action === 'share') {
        await executeSaveTripRef.current(signedInUser, true);
      }
      setPendingAction(null);
    };

    supabase.auth.getSession().then(({ data: { session }, error }) => {
      if (error) {
        console.warn('Session expired or invalid:', error.message);
        setUser(null);
        supabase.auth.signOut().catch(console.error);
      } else {
        setUser(session?.user ?? null);
        if (session?.user) {
          if (isReadOnlyRef.current && currentTripIdRef.current) {
            checkIfOwner(session.user.id, currentTripIdRef.current);
          }
          consumePendingAction(session.user);
        }
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        setUser(null);
        if (!isReadOnlyRef.current) {
          setItinerary(INITIAL_ITINERARY);
          setTripLocation('Kyoto & Osaka');
          setSavedSnapshot(INITIAL_SNAPSHOT);
          setActiveDay(1);
          setCurrentTripId(null);
        }
        setIsEditingInfo(false);
        setIsEditingDay(false);
      } else {
        setUser(session?.user ?? null);
        if (event === 'SIGNED_IN' && session?.user) {
          setIsAuthOpen(false);
          if (isReadOnlyRef.current && currentTripIdRef.current) {
            checkIfOwner(session.user.id, currentTripIdRef.current);
          }
          consumePendingAction(session.user);
        }
      }
    });

    return () => subscription.unsubscribe();
  }, [notify]);

  useEffect(() => {
    if (!isAuthOpen) return;

    const syncSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session?.user) {
        setUser(session.user);
        setIsAuthOpen(false);
        notify(tRef.current('auth.signInSuccess'), 'success');
      }
    };

    window.addEventListener('focus', syncSession);
    window.addEventListener('storage', syncSession);
    return () => {
      window.removeEventListener('focus', syncSession);
      window.removeEventListener('storage', syncSession);
    };
  }, [isAuthOpen, notify]);

  useEffect(() => {
    setIsEditingDay(false);
    setEditingNewItemId(null);
  }, [activeDay]);

  const openConfirm = (config: {
    title: string;
    message: string;
    confirmLabel?: string;
    variant?: 'danger' | 'primary';
    onConfirm: () => void;
  }) => {
    setConfirmState({
      isOpen: true,
      title: config.title,
      message: config.message,
      confirmLabel: config.confirmLabel || t('common.confirm'),
      variant: config.variant || 'primary',
      onConfirm: config.onConfirm,
    });
  };

  const handleImport = ({
    text,
    title,
    location,
  }: {
    text: string;
    title: string;
    location: string;
  }) => {
    const { days, itemCount } = parseItineraryText(text);
    if (itemCount > 0 && days.length > 0) {
      const nextItinerary: Itinerary = { title, days };
      setItinerary(nextItinerary);
      setTripLocation(location);
      setCurrentTripId(null);
      setSavedSnapshot('');
      setActiveDay(1);
      setSearchQuery('');
      setCategoryFilter('all');
      setIsReadOnly(false);
      window.history.replaceState({}, '', window.location.pathname);
      notify(t('toast.imported', { days: days.length, stops: itemCount }), 'success');
    } else {
      notify(t('toast.importError'), 'error');
    }
  };

  const startEditing = () => {
    if (isReadOnly) return;
    setEditTitle(itinerary.title);
    setEditLocation(tripLocation);
    setIsEditingInfo(true);
  };

  const saveInfo = () => {
    setItinerary((prev) => ({ ...prev, title: editTitle.trim() || t('trip.defaultTitle') }));
    setTripLocation(editLocation.trim() || t('trip.unknownLocation'));
    setIsEditingInfo(false);
  };

  const startEditingDay = () => {
    if (isReadOnly || !currentDay) return;
    setEditDayTitle(currentDay.title);
    setEditDayDate(currentDay.date);
    setIsEditingDay(true);
  };

  const saveDayInfo = () => {
    setItinerary((prev) => ({
      ...prev,
      days: prev.days.map((d) =>
        d.day === activeDay
          ? {
              ...d,
              title: editDayTitle.trim() || t('days.dayLabel', { day: d.day }),
              date: editDayDate.trim() || d.date,
            }
          : d
      ),
    }));
    setIsEditingDay(false);
  };

  const handleDeleteDay = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isReadOnly) return;

    if (itinerary.days.length <= 1) {
      notify(t('toast.keepOneDay'), 'warning');
      return;
    }

    const dayToDelete = activeDay;
    openConfirm({
      title: t('confirm.deleteDayTitle', { day: dayToDelete }),
      message: t('confirm.deleteDayMessage', {
        day: dayToDelete,
        title: currentDay?.title || '',
        count: currentDay?.items?.length || 0,
      }),
      confirmLabel: t('confirm.deleteDayBtn'),
      variant: 'danger',
      onConfirm: () => {
        const filteredDays = itinerary.days.filter((d) => d.day !== dayToDelete);
        const reindexedDays = filteredDays.map((d, index) => ({
          ...d,
          day: index + 1,
        }));
        const newActiveDay =
          dayToDelete > reindexedDays.length ? reindexedDays.length : dayToDelete;

        setItinerary((prev) => ({ ...prev, days: reindexedDays }));
        setActiveDay(newActiveDay);
        notify(t('toast.deletedDay', { day: dayToDelete }), 'info');
      },
    });
  };

  const handleAddDay = () => {
    if (isReadOnly) return;
    const nextDayNum = (itinerary.days?.length || 0) + 1;
    const lastDay = itinerary.days?.[itinerary.days.length - 1];
    const nextDate = suggestNextDate(lastDay?.date, nextDayNum);

    setItinerary((prev) => ({
      ...prev,
      days: [
        ...(prev.days || []),
        {
          day: nextDayNum,
          date: nextDate,
          title: t('days.dayLabel', { day: nextDayNum }),
          items: [],
        },
      ],
    }));
    setActiveDay(nextDayNum);
  };

  const handleAddItem = (
    dayId: number,
    preset?: Partial<Pick<ItineraryItem, 'time' | 'location' | 'type' | 'notes'>>
  ) => {
    if (isReadOnly) return;
    const newItemId = `new-${Date.now()}`;
    setSearchQuery('');
    setCategoryFilter('all');

    setItinerary((prev) => {
      const newDays = prev.days.map((day) => {
        if (day.day !== dayId) return day;

        let nextTime = preset?.time || '09:00';
        if (!preset?.time && day.items && day.items.length > 0) {
          const validItems = day.items.filter(Boolean);
          const sortedItems = [...validItems].sort((a, b) => a.time.localeCompare(b.time));
          const lastItem = sortedItems[sortedItems.length - 1];
          if (lastItem) {
            const [h, m] = lastItem.time.split(':').map(Number);
            if (!Number.isNaN(h)) {
              const nextH = Math.min(23, h + 1);
              nextTime = `${String(nextH).padStart(2, '0')}:${String(m || 0).padStart(2, '0')}`;
            }
          }
        }

        const newItem: ItineraryItem = {
          id: newItemId,
          time: nextTime,
          location: preset?.location || t('timeline.newActivityDefault'),
          type: preset?.type || 'activity',
          notes: preset?.notes || '',
          cost: '',
        };

        return {
          ...day,
          items: [...(day.items || []), newItem],
        };
      });
      return { ...prev, days: newDays };
    });

    setEditingNewItemId(newItemId);
  };

  const handleRemoveItem = (dayId: number, itemId: string) => {
    if (isReadOnly) return;

    const targetDay = itinerary.days.find((d) => d.day === dayId);
    const removedItem = targetDay?.items.find((i) => i.id === itemId);

    setItinerary((prev) => ({
      ...prev,
      days: prev.days.map((day) =>
        day.day === dayId
          ? { ...day, items: (day.items || []).filter((item) => item.id !== itemId) }
          : day
      ),
    }));

    if (removedItem) {
      notify(t('toast.removedItem', { location: removedItem.location }), 'info', {
        actionLabel: t('toast.undo'),
        durationMs: 6000,
        onAction: () => {
          setItinerary((prev) => ({
            ...prev,
            days: prev.days.map((day) =>
              day.day === dayId
                ? {
                    ...day,
                    items: [...(day.items || []), removedItem].sort((a, b) =>
                      a.time.localeCompare(b.time)
                    ),
                  }
                : day
            ),
          }));
        },
      });
    }
  };

  const handleUpdateItem = (dayId: number, updatedItem: ItineraryItem) => {
    if (isReadOnly) return;
    setEditingNewItemId(null);
    setItinerary((prev) => ({
      ...prev,
      days: prev.days.map((day) => {
        if (day.day !== dayId) return day;
        const updatedItems = (day.items || [])
          .map((item) => (item.id === updatedItem.id ? updatedItem : item))
          .sort((a, b) => a.time.localeCompare(b.time));
        return { ...day, items: updatedItems };
      }),
    }));
  };

  const handleDuplicateItem = (dayId: number, source: ItineraryItem) => {
    if (isReadOnly) return;
    const copy: ItineraryItem = {
      ...source,
      id: `dup-${Date.now()}`,
      location: `${source.location} ${t('toast.clonedSuffix')}`,
    };
    setItinerary((prev) => ({
      ...prev,
      days: prev.days.map((day) => {
        if (day.day !== dayId) return day;
        const nextItems = [...(day.items || []), copy].sort((a, b) =>
          a.time.localeCompare(b.time)
        );
        return { ...day, items: nextItems };
      }),
    }));
    notify(t('toast.duplicatedItem', { location: source.location }), 'success');
  };

  const handleMoveItemToDay = (fromDayId: number, itemId: string, targetDayId: number) => {
    if (isReadOnly || fromDayId === targetDayId) return;
    const sourceDay = itinerary.days.find((d) => d.day === fromDayId);
    const movingItem = sourceDay?.items.find((i) => i.id === itemId);
    if (!movingItem) return;

    setItinerary((prev) => ({
      ...prev,
      days: prev.days.map((day) => {
        if (day.day === fromDayId) {
          return { ...day, items: day.items.filter((i) => i.id !== itemId) };
        }
        if (day.day === targetDayId) {
          return {
            ...day,
            items: [...(day.items || []), movingItem].sort((a, b) =>
              a.time.localeCompare(b.time)
            ),
          };
        }
        return day;
      }),
    }));

    notify(
      t('toast.movedItem', { location: movingItem.location, day: targetDayId }),
      'success',
      {
        actionLabel: t('toast.viewDay', { day: targetDayId }),
        onAction: () => setActiveDay(targetDayId),
      }
    );
  };

  const queuePendingAction = (action: 'load' | 'save' | 'share') => {
    setPendingAction(action);
    try {
      sessionStorage.setItem(PENDING_ACTION_STORAGE_KEY, action);
    } catch {
      // Ignore storage errors
    }
  };

  const clearPendingAction = () => {
    setPendingAction(null);
    try {
      sessionStorage.removeItem(PENDING_ACTION_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  const handleSaveClick = (openShareAfter = false) => {
    if (isReadOnly) return;
    if (user) {
      executeSaveTrip(user, openShareAfter);
    } else {
      queuePendingAction(openShareAfter ? 'share' : 'save');
      setIsAuthOpen(true);
    }
  };

  const handleShareClick = async () => {
    if (isReadOnly) {
      try {
        await navigator.clipboard.writeText(window.location.href);
        notify(t('toast.pageLinkCopied'), 'success');
      } catch {
        notify(t('toast.copyAddressBar'), 'warning');
      }
      return;
    }

    if (!currentTripId) {
      openConfirm({
        title: t('confirm.saveShareTitle'),
        message: t('confirm.saveShareMessage'),
        confirmLabel: t('confirm.saveShareBtn'),
        onConfirm: () => handleSaveClick(true),
      });
      return;
    }
    setIsShareModalOpen(true);
  };

  const handleLoadClick = () => {
    if (user) {
      setIsLoadModalOpen(true);
    } else {
      queuePendingAction('load');
      setIsAuthOpen(true);
    }
  };

  const resetToNewTrip = () => {
    const newItinerary: Itinerary = {
      title: t('trip.newAdventureTitle'),
      days: [
        {
          day: 1,
          date: t('days.dayLabel', { day: 1 }),
          title: t('trip.arrivalTitle'),
          items: [],
        },
      ],
    };
    const unknownLoc = t('trip.unknownLocation');
    setItinerary(newItinerary);
    setTripLocation(unknownLoc);
    setCurrentTripId(null);
    setSavedSnapshot(createSnapshot(newItinerary, unknownLoc));
    setActiveDay(1);
    setIsReadOnly(false);
    setSearchQuery('');
    setCategoryFilter('all');
    window.history.pushState({}, '', window.location.pathname);
    setIsEditingDay(false);
    setEditDayTitle('');
    setEditDayDate('');
    setIsEditingInfo(false);
    setEditTitle('');
    setEditLocation('');
    setEditingNewItemId(null);
    notify(t('toast.startedNewTrip'), 'info');
  };

  const handleNewTrip = () => {
    if (!isDirty || isReadOnly) {
      resetToNewTrip();
      return;
    }
    openConfirm({
      title: t('confirm.newTripTitle'),
      message: t('confirm.newTripMessage'),
      confirmLabel: t('confirm.newTripBtn'),
      variant: 'danger',
      onConfirm: resetToNewTrip,
    });
  };

  const handleCloneSharedTrip = () => {
    setIsReadOnly(false);
    setCurrentTripId(null);
    setSavedSnapshot('');
    setItinerary((prev) => ({ ...prev, title: `${prev.title} ${t('toast.clonedSuffix')}` }));
    window.history.pushState({}, '', window.location.pathname);
    notify(t('toast.clonedTrip'), 'success');
  };

  const handleCopyMarkdown = async () => {
    try {
      const md = exportItineraryAsMarkdown(itinerary, tripLocation);
      await navigator.clipboard.writeText(md);
      notify(t('toast.markdownCopied'), 'success');
    } catch {
      notify(t('toast.markdownCopyError'), 'error');
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    notify(t('toast.signedOut'), 'info');
  };

  const anyDialogOpen =
    isImportOpen ||
    isAuthOpen ||
    isLoadModalOpen ||
    isShareModalOpen ||
    isAISettingsOpen ||
    isAIPlannerOpen ||
    confirmState.isOpen;

  if (isLoadingShared) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#f8fafc] text-gray-600 gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
        <p className="text-sm font-medium">{t('app.loadingShared')}</p>
      </div>
    );
  }

  if (!currentDay) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f8fafc] text-gray-500 p-4">
        <div className="text-center bg-white p-8 rounded-2xl border border-gray-200 shadow-sm max-w-sm w-full">
          <h1 className="text-xl font-bold text-gray-900 mb-2">{t('app.noItineraryTitle')}</h1>
          <p className="text-sm text-gray-500 mb-5">{t('app.noItineraryDesc')}</p>
          <button
            type="button"
            onClick={resetToNewTrip}
            className="px-4 py-2.5 bg-indigo-600 text-white rounded-xl font-semibold text-sm hover:bg-indigo-700 transition-colors"
          >
            {t('app.startNewTrip')}
          </button>
        </div>
      </div>
    );
  }

  const dayUnitLabel =
    (itinerary?.days?.length || 0) === 1 ? t('trip.daySingular') : t('trip.dayPlural');

  return (
    <div className="min-h-screen bg-[#f8fafc] text-gray-800">
      <a href="#main-content" className="skip-link visually-hidden">
        {t('app.skipToContent')}
      </a>

      {/* Top Navigation */}
      <header className="no-print sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-gray-200">
        <nav aria-label={t('nav.primaryAria')} className="max-w-5xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center gap-1 sm:gap-2">
            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              <div className="bg-indigo-600 p-1.5 sm:p-2 rounded-xl shrink-0 shadow-xs">
                <Plane className="w-4 h-4 sm:w-5 sm:h-5 text-white" aria-hidden="true" />
              </div>
              <div>
                <span className="block text-base sm:text-xl font-bold text-gray-900 tracking-tight leading-none whitespace-nowrap">
                  {t('app.name')}
                </span>
                <span className="text-[11px] text-indigo-600 font-medium hidden sm:block">
                  {t('app.subtitle')}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-0.5 sm:gap-1.5">
              {isReadOnly && (
                <div className="flex items-center gap-1 bg-gray-100 text-gray-700 px-2 py-1 rounded-full text-xs font-semibold border border-gray-200">
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">{t('nav.viewOnly')}</span>
                </div>
              )}

              <button
                type="button"
                onClick={handleNewTrip}
                aria-label={t('nav.newAria')}
                title={t('nav.newTitle')}
                className="p-1.5 sm:p-2 text-gray-600 hover:text-indigo-600 hover:bg-gray-100 rounded-lg transition-colors flex items-center gap-1.5 text-sm font-medium"
              >
                <PlusCircle className="w-4 h-4" aria-hidden="true" />
                <span className="hidden md:inline">{t('nav.new')}</span>
              </button>

              <button
                type="button"
                onClick={handleLoadClick}
                aria-label={user ? t('nav.loadAria') : t('nav.loadAriaLogin')}
                title={user ? t('nav.loadTitle') : t('nav.loadTitleLogin')}
                className="p-1.5 sm:p-2 text-gray-600 hover:text-indigo-600 hover:bg-gray-100 rounded-lg transition-colors flex items-center gap-1.5 text-sm font-medium"
              >
                <FolderOpen className="w-4 h-4" aria-hidden="true" />
                <span className="hidden md:inline">{t('nav.load')}</span>
              </button>

              {!isReadOnly && (
                <>
                  <button
                    type="button"
                    onClick={() => setIsImportOpen(true)}
                    aria-label={t('nav.importAria')}
                    title={t('nav.importTitle')}
                    className="p-1.5 sm:p-2 text-gray-600 hover:text-indigo-600 hover:bg-gray-100 rounded-lg transition-colors flex items-center gap-1.5 text-sm font-medium"
                  >
                    <Upload className="w-4 h-4" aria-hidden="true" />
                    <span className="hidden md:inline">{t('nav.import')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSaveClick(false)}
                    disabled={isSaving}
                    aria-label={currentTripId ? t('nav.saveAriaUpdate') : t('nav.saveAriaNew')}
                    title={currentTripId ? t('nav.saveTitleUpdate') : t('nav.saveTitleNew')}
                    className={`relative p-1.5 sm:p-2 rounded-lg transition-colors flex items-center gap-1.5 text-sm font-medium ${
                      isDirty
                        ? 'text-indigo-700 bg-indigo-50 hover:bg-indigo-100'
                        : 'text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    {isSaving ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Save className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span className="hidden md:inline">{t('nav.save')}</span>
                    {isDirty && (
                      <span
                        className="w-2 h-2 rounded-full bg-amber-500 absolute top-1 right-1 md:static"
                        aria-label={t('nav.unsavedChangesAria')}
                      />
                    )}
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={toggleLocale}
                aria-label={t('app.switchLanguageAria')}
                title={t('app.switchLanguageAria')}
                className="px-1.5 py-1 sm:px-2.5 sm:py-1.5 text-gray-600 hover:text-indigo-600 hover:bg-gray-100 rounded-lg transition-colors flex items-center gap-1 text-xs font-bold border border-gray-200/80"
              >
                <Languages className="w-3.5 h-3.5 hidden sm:inline" aria-hidden="true" />
                <span>{locale === 'zh-TW' ? 'EN' : '繁中'}</span>
              </button>

              <div className="h-5 w-px bg-gray-200 mx-0.5 hidden sm:block" />

              <button
                type="button"
                onClick={handleShareClick}
                aria-label={t('nav.shareAria')}
                className="flex items-center justify-center p-1.5 sm:px-3 sm:py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 rounded-full sm:rounded-lg transition-colors text-sm font-semibold"
              >
                <Share2 className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline ml-1.5">{t('nav.share')}</span>
              </button>

              {user ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label={t('nav.logOutAria')}
                  title={t('nav.signedInAs', { email: user.email || '' })}
                  className="flex items-center gap-1.5 p-1.5 sm:px-3 sm:py-1.5 bg-red-50 text-red-600 hover:bg-red-100 rounded-full sm:rounded-lg transition-colors border border-red-100 text-sm font-semibold whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">{t('nav.logOut')}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsAuthOpen(true)}
                  aria-label={t('nav.logInAria')}
                  className="flex items-center gap-1.5 p-1.5 sm:px-3 sm:py-1.5 bg-indigo-600 text-white hover:bg-indigo-700 rounded-full sm:rounded-lg transition-colors shadow-sm shadow-indigo-200 text-sm font-semibold whitespace-nowrap shrink-0"
                >
                  <User className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">{t('nav.logIn')}</span>
                </button>
              )}
            </div>
          </div>
        </nav>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 focus:outline-none"
      >
        {/* Header Section */}
        <section aria-label={t('trip.detailsAria')} className="mb-6 sm:mb-8">
          {isEditingInfo ? (
            <div className="bg-white p-4 sm:p-6 rounded-2xl border border-indigo-200 shadow-sm space-y-4 animate-fadeIn">
              <div>
                <label
                  htmlFor={tripTitleInputId}
                  className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1"
                >
                  {t('trip.nameLabel')}
                </label>
                <input
                  id={tripTitleInputId}
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') saveInfo();
                    if (e.key === 'Escape') setIsEditingInfo(false);
                  }}
                  className="w-full bg-transparent text-xl sm:text-2xl font-bold text-gray-900 border-b-2 border-indigo-100 focus:border-indigo-600 focus:outline-none py-1 transition-colors placeholder-gray-300"
                  placeholder={t('trip.namePlaceholder')}
                  autoFocus
                />
              </div>
              <div>
                <label
                  htmlFor={tripLocInputId}
                  className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1"
                >
                  {t('trip.locationLabel')}
                </label>
                <div className="flex items-center gap-2 text-gray-700">
                  <MapIcon className="w-5 h-5 text-gray-400 shrink-0" aria-hidden="true" />
                  <input
                    id={tripLocInputId}
                    type="text"
                    value={editLocation}
                    onChange={(e) => setEditLocation(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') saveInfo();
                      if (e.key === 'Escape') setIsEditingInfo(false);
                    }}
                    className="flex-1 bg-transparent font-medium border-b-2 border-indigo-100 focus:border-indigo-600 focus:outline-none py-1 transition-colors placeholder-gray-300"
                    placeholder={t('trip.locationPlaceholder')}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditingInfo(false)}
                  className="px-3.5 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="button"
                  onClick={saveInfo}
                  className="px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm transition-colors flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  {t('common.save')}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-start gap-2">
                  <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2 leading-tight break-words">
                    {itinerary?.title || t('trip.defaultTitle')}
                  </h1>
                  {!isReadOnly && (
                    <button
                      type="button"
                      onClick={startEditing}
                      aria-label={t('trip.editInfoAria')}
                      title={t('trip.editInfoTitle')}
                      className="no-print mt-1 p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-white hover:shadow-sm rounded-full transition-all border border-transparent hover:border-gray-200 shrink-0"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 text-sm text-gray-600">
                  <span className="flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-gray-400" aria-hidden="true" />
                    {itinerary?.days?.length || 0} {dayUnitLabel}
                  </span>
                  <span className="text-gray-300" aria-hidden="true">
                    •
                  </span>
                  <span className="flex items-center gap-1.5">
                    <MapIcon className="w-4 h-4 text-gray-400" aria-hidden="true" />
                    {tripLocation}
                  </span>

                  {user && !isReadOnly && (
                    <span className="inline-flex items-center gap-1 text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full text-xs font-medium max-w-[220px] truncate">
                      <User className="w-3 h-3 shrink-0" aria-hidden="true" />
                      {user.email}
                    </span>
                  )}

                  {!isReadOnly && (
                    <span
                      className={`no-print inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        isDirty
                          ? 'text-amber-700 bg-amber-50 border border-amber-200/70'
                          : currentTripId
                          ? 'text-emerald-700 bg-emerald-50 border border-emerald-200/70'
                          : 'text-gray-600 bg-gray-100'
                      }`}
                    >
                      {isDirty
                        ? currentTripId
                          ? t('trip.statusUnsaved')
                          : t('trip.statusLocalDraft')
                        : currentTripId
                        ? t('trip.statusSaved')
                        : t('trip.statusTemplate')}
                    </span>
                  )}
                </div>
              </div>

              {isReadOnly ? (
                <button
                  type="button"
                  onClick={handleCloneSharedTrip}
                  className="no-print shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl shadow-sm transition-colors"
                >
                  <CopyPlus className="w-4 h-4" aria-hidden="true" />
                  {t('trip.duplicateAndEdit')}
                </button>
              ) : (
                <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsAIPlannerOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white text-xs sm:text-sm font-semibold rounded-xl shadow-sm shadow-indigo-200 transition-all"
                  >
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    <span>{t('ai.planButton')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsAISettingsOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 hover:border-indigo-300 text-xs sm:text-sm font-semibold rounded-xl shadow-xs transition-colors"
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        aiSettings.apiKey.trim() ? 'bg-emerald-500' : 'bg-gray-300'
                      }`}
                      aria-hidden="true"
                    />
                    <Settings className="w-4 h-4 text-gray-500" aria-hidden="true" />
                    <span>{t('ai.settingsButton')}</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Day Selector */}
        <DaySelector
          days={itinerary?.days || []}
          activeDay={activeDay}
          isReadOnly={isReadOnly}
          onSelectDay={setActiveDay}
          onAddDay={handleAddDay}
        />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
          {/* Main Timeline */}
          <div className="lg:col-span-2 space-y-5">
            <section
              aria-label={t('timeline.sectionAria', { day: currentDay.day })}
              className="bg-white rounded-2xl p-4 sm:p-6 shadow-sm border border-gray-200"
            >
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 mb-5 border-b border-gray-100 pb-4">
                {isEditingDay ? (
                  <div className="flex-1 w-full bg-indigo-50 p-4 rounded-xl border border-indigo-100 animate-fadeIn">
                    <div className="flex flex-col sm:flex-row gap-3 mb-3">
                      <div className="flex-1">
                        <label
                          htmlFor={dayDateInputId}
                          className="block text-xs font-bold text-indigo-800 uppercase tracking-wider mb-1"
                        >
                          {t('timeline.dateLabel')}
                        </label>
                        <input
                          id={dayDateInputId}
                          type="text"
                          value={editDayDate}
                          onChange={(e) => setEditDayDate(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') saveDayInfo();
                            if (e.key === 'Escape') setIsEditingDay(false);
                          }}
                          className="w-full bg-white border border-indigo-200 rounded-lg px-3 py-2 text-sm font-medium focus:ring-2 focus:ring-indigo-500 outline-none"
                          placeholder={t('timeline.datePlaceholder')}
                        />
                      </div>
                      <div className="flex-[2]">
                        <label
                          htmlFor={dayTitleInputId}
                          className="block text-xs font-bold text-indigo-800 uppercase tracking-wider mb-1"
                        >
                          {t('timeline.dayTitleLabel')}
                        </label>
                        <input
                          id={dayTitleInputId}
                          type="text"
                          autoFocus
                          value={editDayTitle}
                          onChange={(e) => setEditDayTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') saveDayInfo();
                            if (e.key === 'Escape') setIsEditingDay(false);
                          }}
                          className="w-full bg-white border border-indigo-200 rounded-lg px-3 py-2 text-sm font-bold text-gray-900 focus:ring-2 focus:ring-indigo-500 outline-none"
                          placeholder={t('timeline.dayTitlePlaceholder')}
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setIsEditingDay(false)}
                        className="px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-white rounded-lg transition-colors border border-transparent hover:border-gray-200"
                      >
                        {t('common.cancel')}
                      </button>
                      <button
                        type="button"
                        onClick={saveDayInfo}
                        className="px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" />
                        {t('common.save')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-xl font-bold text-gray-900">
                        {t('timeline.dayHeader', {
                          day: currentDay.day,
                          title: currentDay.title,
                        })}
                      </h2>
                      <p className="text-sm text-gray-500 mt-0.5">{currentDay.date}</p>
                    </div>
                    {!isReadOnly && (
                      <div className="no-print flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={startEditingDay}
                          aria-label={t('timeline.editDayAria', { day: currentDay.day })}
                          className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                          title={t('timeline.editDayTitle')}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={handleDeleteDay}
                          aria-label={t('timeline.deleteDayAria', { day: currentDay.day })}
                          className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title={t('timeline.deleteDayTitle')}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Search & Filter Toolbar */}
              {((currentDay.items && currentDay.items.length > 0) ||
                searchQuery ||
                categoryFilter !== 'all') && (
                <div className="no-print mb-5 space-y-2.5">
                  <div className="relative">
                    <label htmlFor={timelineSearchId} className="sr-only">
                      {t('timeline.searchAria', { day: currentDay.day })}
                    </label>
                    <Search
                      className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      id={timelineSearchId}
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t('timeline.searchPlaceholder', { day: currentDay.day })}
                      className="w-full pl-9 pr-8 py-2 text-sm bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-indigo-500 outline-none transition-colors"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label={t('timeline.clearSearchAria')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCategoryFilter('all')}
                      aria-pressed={categoryFilter === 'all'}
                      className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                        categoryFilter === 'all'
                          ? 'bg-gray-900 text-white border-gray-900'
                          : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      {t('timeline.filterAll')}
                    </button>
                    {(Object.keys(TYPE_META) as ItineraryItem['type'][]).map((type) => {
                      const meta = TYPE_META[type];
                      const active = categoryFilter === type;
                      return (
                        <button
                          key={type}
                          type="button"
                          onClick={() => setCategoryFilter(active ? 'all' : type)}
                          aria-pressed={active}
                          className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                            active
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                          }`}
                        >
                          {t(meta.labelKey)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Timeline List / Empty States */}
              {currentDay.items.length === 0 ? (
                <div className="text-center py-10 px-4 rounded-xl bg-slate-50/80 border border-dashed border-gray-200">
                  <Sparkles className="w-8 h-8 text-indigo-400 mx-auto mb-2" aria-hidden="true" />
                  <h3 className="text-base font-bold text-gray-800 mb-1">
                    {t('timeline.emptyTitle', { day: currentDay.day })}
                  </h3>
                  <p className="text-sm text-gray-500 mb-5">{t('timeline.emptyDesc')}</p>
                  {!isReadOnly && (
                    <div className="flex flex-wrap justify-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleAddItem(currentDay.day, {
                            time: '09:00',
                            type: 'activity',
                            location: '',
                          })
                        }
                        className="px-3 py-1.5 text-xs font-semibold bg-white border border-gray-200 hover:border-indigo-300 hover:text-indigo-700 rounded-lg shadow-xs transition-colors"
                      >
                        {t('timeline.presetMorning')}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleAddItem(currentDay.day, {
                            time: '12:30',
                            type: 'food',
                            location: '',
                          })
                        }
                        className="px-3 py-1.5 text-xs font-semibold bg-white border border-gray-200 hover:border-orange-300 hover:text-orange-700 rounded-lg shadow-xs transition-colors"
                      >
                        {t('timeline.presetLunch')}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleAddItem(currentDay.day, {
                            time: '15:00',
                            type: 'hotel',
                            location: '',
                            notes: t('timeline.presetHotelNotes'),
                          })
                        }
                        className="px-3 py-1.5 text-xs font-semibold bg-white border border-gray-200 hover:border-purple-300 hover:text-purple-700 rounded-lg shadow-xs transition-colors"
                      >
                        {t('timeline.presetHotel')}
                      </button>
                    </div>
                  )}
                </div>
              ) : filteredDayItems.length === 0 ? (
                <div className="text-center py-8 px-4 rounded-xl bg-gray-50 border border-gray-200">
                  <p className="text-sm font-medium text-gray-700 mb-2">{t('timeline.noMatches')}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setCategoryFilter('all');
                    }}
                    className="text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    {t('timeline.clearFilters')}
                  </button>
                </div>
              ) : (
                <ol className="space-y-1">
                  {filteredDayItems.map((item) => (
                    <TimelineItem
                      key={item.id}
                      item={item}
                      dayOptions={dayOptions}
                      currentDay={currentDay.day}
                      initialEditing={editingNewItemId === item.id}
                      onUpdate={(updatedItem) => handleUpdateItem(currentDay.day, updatedItem)}
                      onDelete={(itemId) => handleRemoveItem(currentDay.day, itemId)}
                      onDuplicate={(source) => handleDuplicateItem(currentDay.day, source)}
                      onMoveToDay={(itemId, targetDay) =>
                        handleMoveItemToDay(currentDay.day, itemId, targetDay)
                      }
                      isReadOnly={isReadOnly}
                    />
                  ))}
                </ol>
              )}

              {!isReadOnly && (
                <button
                  type="button"
                  onClick={() => handleAddItem(currentDay.day)}
                  className="no-print w-full mt-5 py-3 border-2 border-dashed border-gray-300 rounded-xl flex items-center justify-center gap-2 text-gray-600 font-semibold text-sm hover:bg-indigo-50/50 hover:border-indigo-300 hover:text-indigo-700 transition-all"
                >
                  <Plus className="w-5 h-5" aria-hidden="true" />
                  {t('timeline.addActivity')}
                </button>
              )}
            </section>
          </div>

          {/* Live Insights Sidebar */}
          <div className="lg:col-span-1">
            <div className="sticky top-24">
              <TripInsightsSidebar
                itinerary={itinerary}
                currentDay={currentDay}
                onCopyMarkdown={handleCopyMarkdown}
                activeCategory={categoryFilter}
                onSelectCategory={(cat) => setCategoryFilter(cat)}
              />
            </div>
          </div>
        </div>
      </main>

      <ImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onImport={handleImport}
      />

      <ShareModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        tripId={currentTripId}
        tripTitle={itinerary.title}
        onNotify={notify}
      />

      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => {
          setIsAuthOpen(false);
          suppressBeforeUnloadRef.current = false;
          clearPendingAction();
        }}
        onNotify={notify}
        onBeforeOAuthRedirect={() => {
          suppressBeforeUnloadRef.current = true;
        }}
        onSuccess={async () => {
          suppressBeforeUnloadRef.current = false;
          const {
            data: { session },
          } = await supabase.auth.getSession();
          if (session?.user) {
            if (pendingAction === 'load') {
              setIsLoadModalOpen(true);
            } else if (pendingAction === 'save') {
              await executeSaveTrip(session.user, false);
            } else if (pendingAction === 'share') {
              await executeSaveTrip(session.user, true);
            }
          }
          clearPendingAction();
        }}
      />

      <LoadTripModal
        isOpen={isLoadModalOpen}
        onClose={() => setIsLoadModalOpen(false)}
        userId={user?.id || ''}
        currentTripId={currentTripId}
        onSelectTrip={(trip) => {
          applyLoadedTrip(trip, false);
          notify(t('toast.loadedTrip', { title: trip.title || t('load.untitled') }), 'success');
        }}
        onTripDeleted={(deletedId) => {
          if (deletedId === currentTripId) {
            setCurrentTripId(null);
            setSavedSnapshot('');
          }
        }}
        onNotify={notify}
      />

      <AISettingsModal
        isOpen={isAISettingsOpen}
        settings={aiSettings}
        onSave={(next) => {
          setAISettings(next);
          saveAISettings(next);
        }}
        onClose={() => setIsAISettingsOpen(false)}
        onNotify={notify}
      />

      <AIPlannerModal
        isOpen={isAIPlannerOpen}
        onClose={() => setIsAIPlannerOpen(false)}
        onOpenSettings={() => setIsAISettingsOpen(true)}
        aiSettings={aiSettings}
        currentLocation={tripLocation}
        currentDayNumber={currentDay.day}
        currentDayTitle={currentDay.title}
        currentDayItems={currentDay.items || []}
        onApplyFullTrip={({ title, location, days }) => {
          setItinerary({ title, days });
          setTripLocation(location);
          setCurrentTripId(null);
          setSavedSnapshot('');
          setActiveDay(1);
          setSearchQuery('');
          setCategoryFilter('all');
          const totalStops = days.reduce((sum, d) => sum + d.items.length, 0);
          notify(t('aiPlanner.appliedFullToast', { days: days.length, stops: totalStops }), 'success');
        }}
        onApplySingleDay={({ dayTitle, items, replace }) => {
          setItinerary((prev) => ({
            ...prev,
            days: prev.days.map((d) => {
              if (d.day !== currentDay.day) return d;
              const mergedItems = replace ? items : [...(d.items || []), ...items];
              return {
                ...d,
                title: dayTitle || d.title,
                items: mergedItems.sort((a, b) => a.time.localeCompare(b.time)),
              };
            }),
          }));
          notify(
            t('aiPlanner.appliedDayToast', { stops: items.length, day: currentDay.day }),
            'success'
          );
        }}
      />

      <ConfirmDialog
        isOpen={confirmState.isOpen}
        title={confirmState.title}
        message={confirmState.message}
        confirmLabel={confirmState.confirmLabel}
        variant={confirmState.variant}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState((prev) => ({ ...prev, isOpen: false }))}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} suppressed={anyDialogOpen} />
    </div>
  );
}
