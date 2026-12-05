export interface ItineraryItem {
  id: string;
  time: string;
  location: string;
  type: 'activity' | 'food' | 'transport' | 'hotel' | 'other';
  notes?: string;
  cost?: string;
  link?: string;
}

export interface DayPlan {
  day: number;
  date: string;
  title: string;
  items: ItineraryItem[];
}

export interface Itinerary {
  title: string;
  days: DayPlan[];
}

export type ChatMessage = {
  role: 'user' | 'model';
  text: string;
  timestamp: Date;
};

export interface SavedTrip {
  id: string;
  user_id: string;
  title: string;
  location: string;
  updated_at: string;
  itinerary_data: Itinerary;
  is_public?: boolean;
}