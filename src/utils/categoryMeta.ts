import type React from 'react';
import { Camera, Utensils, Train, BedDouble, Tag } from 'lucide-react';
import type { ItineraryItem } from '../types';
import type { TranslationKey } from '../i18n/translations';

export const TYPE_META: Record<
  ItineraryItem['type'],
  {
    labelKey: TranslationKey;
    badgeClass: string;
    dotClass: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  activity: {
    labelKey: 'category.activity',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    dotClass: 'bg-blue-500',
    Icon: Camera,
  },
  food: {
    labelKey: 'category.food',
    badgeClass: 'bg-orange-50 text-orange-700 border-orange-200',
    dotClass: 'bg-orange-500',
    Icon: Utensils,
  },
  transport: {
    labelKey: 'category.transport',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    dotClass: 'bg-slate-500',
    Icon: Train,
  },
  hotel: {
    labelKey: 'category.hotel',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
    dotClass: 'bg-purple-500',
    Icon: BedDouble,
  },
  other: {
    labelKey: 'category.other',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-500',
    Icon: Tag,
  },
};
