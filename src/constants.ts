import type { Itinerary } from './types';

export const INITIAL_ITINERARY: Itinerary = {
  title: "Japan: Kyoto & Osaka Autumn Trip",
  days: [
    {
      day: 1,
      date: "2024-11-15",
      title: "Arrival & Kyoto Night",
      items: [
        {
          id: '1-1',
          time: '14:00',
          location: 'Kansai International Airport (KIX)',
          type: 'transport',
          notes: 'Pick up JR Pass and Pocket WiFi.',
          cost: '¥0'
        },
        {
          id: '1-2',
          time: '15:16',
          location: 'Haruka Express to Kyoto',
          type: 'transport',
          notes: 'Platform 4. Use JR Pass.',
          cost: 'JR Pass'
        },
        {
          id: '1-3',
          time: '17:00',
          location: 'Hotel Granvia Kyoto',
          type: 'hotel',
          notes: 'Check-in. Leave luggage.',
          cost: 'Paid'
        },
        {
          id: '1-4',
          time: '18:30',
          location: 'Pontocho Alley',
          type: 'food',
          notes: 'Dinner at a riverside restaurant. Try Kawayuka if weather permits.',
          cost: '¥5000'
        }
      ]
    },
    {
      day: 2,
      date: "2024-11-16",
      title: "Traditional Kyoto",
      items: [
        {
          id: '2-1',
          time: '08:00',
          location: 'Fushimi Inari Taisha',
          type: 'activity',
          notes: 'Hike the Torii gates early to avoid crowds.',
          cost: 'Free'
        },
        {
          id: '2-2',
          time: '11:00',
          location: 'Kiyomizu-dera Temple',
          type: 'activity',
          notes: 'Iconic wooden stage. Great view of the city.',
          cost: '¥400'
        },
        {
          id: '2-3',
          time: '13:00',
          location: 'Ninenzaka & Sannenzaka',
          type: 'activity',
          notes: 'Shopping street. Visit the tatami Starbucks.',
          cost: 'Shopping'
        },
        {
          id: '2-4',
          time: '19:00',
          location: 'Gion District',
          type: 'activity',
          notes: 'Geisha spotting and tea houses.',
          cost: 'Free'
        }
      ]
    },
    {
      day: 3,
      date: "2024-11-17",
      title: "Arashiyama Nature",
      items: [
        {
          id: '3-1',
          time: '09:00',
          location: 'Arashiyama Bamboo Grove',
          type: 'activity',
          notes: 'Walk through the bamboo forest.',
          cost: 'Free'
        },
        {
          id: '3-2',
          time: '10:30',
          location: 'Tenryu-ji Temple',
          type: 'activity',
          notes: 'Beautiful zen garden.',
          cost: '¥500'
        },
        {
          id: '3-3',
          time: '12:00',
          location: '% Arabica Kyoto Arashiyama',
          type: 'food',
          notes: 'Famous coffee with a view of the river.',
          cost: '¥600'
        },
        {
          id: '3-4',
          time: '15:00',
          location: 'Travel to Osaka',
          type: 'transport',
          notes: 'Hankyu Line to Umeda.',
          cost: '¥400'
        }
      ]
    },
     {
      day: 4,
      date: "2024-11-18",
      title: "Osaka Food & Fun",
      items: [
        {
          id: '4-1',
          time: '10:00',
          location: 'Osaka Castle',
          type: 'activity',
          notes: 'Historical landmark.',
          cost: '¥600'
        },
        {
          id: '4-2',
          time: '13:00',
          location: 'Kuromon Ichiba Market',
          type: 'food',
          notes: 'Seafood, wagyu beef, and street food.',
          cost: 'Varies'
        },
        {
          id: '4-3',
          time: '18:00',
          location: 'Dotonbori',
          type: 'activity',
          notes: 'Glico Man sign, Takoyaki, Okonomiyaki.',
          cost: '¥2000'
        }
      ]
    }
  ]
};
