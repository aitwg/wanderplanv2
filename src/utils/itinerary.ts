import type { DayPlan, Itinerary, ItineraryItem } from '../types';

/**
 * Parse a single CSV line respecting quoted values and escaped quotes.
 */
function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

/**
 * Normalize time strings like "9:00" -> "09:00" for consistent sorting and <input type="time">.
 */
export function normalizeTime(rawTime: string): string {
  const match = rawTime.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return rawTime.trim() || '--:--';
  const h = Math.min(23, Math.max(0, Number(match[1])));
  const m = Math.min(59, Math.max(0, Number(match[2])));
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Parse pasted TSV (Excel/Google Sheets) or CSV text into structured DayPlan[].
 */
export function parseItineraryText(text: string): { days: DayPlan[]; itemCount: number } {
  const lines = text
    .trim()
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0);

  if (lines.length === 0) {
    return { days: [], itemCount: 0 };
  }

  const isTabSeparated = lines[0].includes('\t');
  const itemsByDay: Record<string, ItineraryItem[]> = {};
  const dayOrder: string[] = [];
  let itemCount = 0;

  lines.forEach((line, idx) => {
    const parts = isTabSeparated
      ? line.split('\t').map((p) => p.trim())
      : parseCsvLine(line);

    if (idx === 0 && parts.length > 0) {
      const firstCell = parts[0].toLowerCase();
      if (firstCell.includes('date') || firstCell.includes('day')) {
        return;
      }
    }

    if (parts.length < 2) return;

    const dayKey = parts[0] || 'Unscheduled';
    const rawTime = parts[1] || '';
    const location = parts[2] || 'Unknown Location';
    const rawType = parts[3] ? parts[3].toLowerCase() : '';
    const notes = parts[4] || '';
    const cost = parts[5] || '';
    const link = parts[6] || '';

    const time = normalizeTime(rawTime);

    let type: ItineraryItem['type'] = 'activity';
    if (
      rawType === 'activity' ||
      rawType === 'food' ||
      rawType === 'transport' ||
      rawType === 'hotel' ||
      rawType === 'other'
    ) {
      type = rawType;
    } else {
      const combined = `${rawType} ${location} ${notes}`.toLowerCase();
      if (combined.includes('hotel') || combined.includes('check-in') || combined.includes('stay')) {
        type = 'hotel';
      } else if (
        combined.includes('train') ||
        combined.includes('bus') ||
        combined.includes('flight') ||
        combined.includes('airport') ||
        combined.includes('station') ||
        combined.includes('express')
      ) {
        type = 'transport';
      } else if (
        combined.includes('lunch') ||
        combined.includes('dinner') ||
        combined.includes('breakfast') ||
        combined.includes('cafe') ||
        combined.includes('coffee') ||
        combined.includes('restaurant') ||
        combined.includes('food') ||
        combined.includes('market')
      ) {
        type = 'food';
      } else if (rawType) {
        type = 'other';
      }
    }

    const item: ItineraryItem = {
      id: `imp-${Date.now()}-${idx}`,
      time,
      location,
      type,
      notes,
      cost,
      ...(link ? { link } : {}),
    };

    if (!itemsByDay[dayKey]) {
      itemsByDay[dayKey] = [];
      dayOrder.push(dayKey);
    }
    itemsByDay[dayKey].push(item);
    itemCount++;
  });

  const days: DayPlan[] = dayOrder.map((dayKey, index) => ({
    day: index + 1,
    date: dayKey,
    title: dayKey,
    items: itemsByDay[dayKey].sort((a, b) => a.time.localeCompare(b.time)),
  }));

  return { days, itemCount };
}

/**
 * Increment a YYYY-MM-DD date string by 1 day, or fallback to "Day N".
 */
export function suggestNextDate(previousDate: string | undefined, nextDayNum: number): string {
  if (previousDate && /^\d{4}-\d{2}-\d{2}$/.test(previousDate.trim())) {
    const [y, m, d] = previousDate.trim().split('-').map(Number);
    const date = new Date(Date.UTC(y, m - 1, d + 1));
    if (!Number.isNaN(date.getTime())) {
      return date.toISOString().slice(0, 10);
    }
  }
  return `Day ${nextDayNum}`;
}

/**
 * Extract currency label and numeric value from a freeform cost string like "¥5,000" or "$25.50".
 */
export function parseCostAmount(cost?: string): { currency: string; amount: number } | null {
  if (!cost) return null;
  const trimmed = cost.trim();
  if (!trimmed) return null;

  const numMatch = trimmed.match(/[\d,]+(?:\.\d+)?/);
  if (!numMatch) return null;

  const amount = Number(numMatch[0].replace(/,/g, ''));
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const symbol = trimmed.replace(numMatch[0], '').trim() || '$';
  return { currency: symbol, amount };
}

/**
 * Summarize numeric costs grouped by currency symbol.
 */
export function summarizeCosts(items: ItineraryItem[]): Array<{ currency: string; total: number }> {
  const totals = new Map<string, number>();

  for (const item of items) {
    const parsed = parseCostAmount(item.cost);
    if (!parsed) continue;
    totals.set(parsed.currency, (totals.get(parsed.currency) || 0) + parsed.amount);
  }

  return Array.from(totals.entries()).map(([currency, total]) => ({ currency, total }));
}

/**
 * Format a numeric cost total nicely (e.g. ¥5,000 or $12.50).
 */
export function formatCurrencyTotal(currency: string, total: number): string {
  const formatted = Number.isInteger(total)
    ? total.toLocaleString()
    : total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${currency}${formatted}`;
}

/**
 * Build a Google Maps route URL for all valid locations in a day.
 */
export function buildDayGoogleMapsUrl(items: ItineraryItem[]): string | null {
  const locations = items
    .map((i) => i.location.trim())
    .filter((loc) => loc.length > 0 && loc !== 'New Activity');

  if (locations.length === 0) return null;
  if (locations.length === 1) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(locations[0])}`;
  }

  const origin = encodeURIComponent(locations[0]);
  const destination = encodeURIComponent(locations[locations.length - 1]);
  const waypoints = locations.slice(1, -1).slice(0, 8).map(encodeURIComponent).join('|');
  const waypointParam = waypoints ? `&waypoints=${waypoints}` : '';
  return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}${waypointParam}`;
}

/**
 * Convert an entire itinerary into clean Markdown for copying or offline notes.
 */
export function exportItineraryAsMarkdown(itinerary: Itinerary, location: string): string {
  const lines: string[] = [
    `# ${itinerary.title}`,
    `**Location:** ${location} | **Days:** ${itinerary.days.length}`,
    '',
  ];

  for (const day of itinerary.days) {
    lines.push(`## Day ${day.day}: ${day.title} (${day.date})`);
    if (day.items.length === 0) {
      lines.push('- _No activities planned_');
    } else {
      for (const item of day.items) {
        const meta = [item.type.toUpperCase(), item.cost ? `Cost: ${item.cost}` : '']
          .filter(Boolean)
          .join(' · ');
        lines.push(`- **${item.time}** — **${item.location}** (${meta})`);
        if (item.notes) {
          lines.push(`  - ${item.notes.replace(/\n/g, ' ')}`);
        }
        if (item.link) {
          lines.push(`  - Link: ${item.link}`);
        }
      }
    }
    lines.push('');
  }

  return lines.join('\n');
}
