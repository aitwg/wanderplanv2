import type { DayPlan, ItineraryItem } from '../types';
import type { Locale } from '../i18n/translations';
import { normalizeTime } from '../utils/itinerary';

export interface AISettings {
  apiKey: string;
  serviceName: string;
  model: string;
  useCustomModel: boolean;
  apiUrl: string;
}

export const AI_SETTINGS_STORAGE_KEY = 'wanderplan_ai_settings_v1';

export const PRESET_MODELS = [
  'gpt-4o-mini',
  'gpt-4o',
  'gemini-flash-latest',
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
  'deepseek-chat',
] as const;

export const DEFAULT_AI_SETTINGS: AISettings = {
  apiKey: '',
  serviceName: 'OpenAI 相容服務',
  model: 'gpt-4o-mini',
  useCustomModel: false,
  apiUrl: 'https://api.openai.com/v1',
};

export function loadAISettings(): AISettings {
  try {
    const raw = localStorage.getItem(AI_SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_AI_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AISettings>;
    return {
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
      serviceName:
        typeof parsed.serviceName === 'string' && parsed.serviceName.trim()
          ? parsed.serviceName
          : DEFAULT_AI_SETTINGS.serviceName,
      model:
        typeof parsed.model === 'string' && parsed.model.trim()
          ? parsed.model
          : DEFAULT_AI_SETTINGS.model,
      useCustomModel: Boolean(parsed.useCustomModel),
      apiUrl:
        typeof parsed.apiUrl === 'string' && parsed.apiUrl.trim()
          ? parsed.apiUrl
          : DEFAULT_AI_SETTINGS.apiUrl,
    };
  } catch {
    return DEFAULT_AI_SETTINGS;
  }
}

export function saveAISettings(settings: AISettings): void {
  localStorage.setItem(AI_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}

/**
 * Normalize either a base URL (e.g. https://api.openai.com/v1) or a full
 * /chat/completions endpoint URL into a ready-to-fetch completions URL.
 */
export function resolveChatCompletionsUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  if (!trimmed) {
    throw new Error('API URL is required.');
  }
  if (/\/chat\/completions$/i.test(trimmed)) {
    return trimmed;
  }
  if (/\/v\d+(?:alpha|beta)?$/i.test(trimmed) || /\/openai$/i.test(trimmed)) {
    return `${trimmed}/chat/completions`;
  }
  return `${trimmed}/v1/chat/completions`;
}

function supportsReasoningEffort(model: string, apiUrl: string): boolean {
  const m = model.toLowerCase();
  const u = apiUrl.toLowerCase();
  return (
    m.includes('gemini') ||
    m.startsWith('o1') ||
    m.startsWith('o3') ||
    m.startsWith('o4') ||
    m.includes('gpt-5') ||
    u.includes('generativelanguage.googleapis.com') ||
    u.includes('gemini')
  );
}

interface ChatCompletionChoice {
  message?: {
    content?: string | Array<{ type?: string; text?: string }> | null;
    reasoning_content?: string | null;
    reasoning?: string | null;
  };
  delta?: {
    content?: string | null;
    reasoning_content?: string | null;
  };
  text?: string | null;
  finish_reason?: string | null;
}

interface GeminiCandidate {
  content?: {
    parts?: Array<{ text?: string }>;
  };
}

interface ChatCompletionResponse {
  id?: string;
  model?: string;
  choices?: ChatCompletionChoice[];
  candidates?: GeminiCandidate[];
  output_text?: string;
  output?: Array<{
    content?: Array<{ text?: string }>;
  }>;
  error?: {
    message?: string;
  };
}

function extractFromObject(data: unknown, allowReasoningFallback: boolean): string {
  if (!data || typeof data !== 'object') return '';

  if (Array.isArray(data)) {
    return data.map((item) => extractFromObject(item, allowReasoningFallback)).join('');
  }

  const obj = data as ChatCompletionResponse;
  const choice = obj.choices?.[0];
  if (choice) {
    const content = choice.message?.content;
    if (typeof content === 'string' && content) return content;
    if (Array.isArray(content)) {
      const joined = content
        .map((part) => (typeof part?.text === 'string' ? part.text : ''))
        .join('\n');
      if (joined) return joined;
    }
    if (typeof choice.text === 'string' && choice.text) return choice.text;
    if (typeof choice.delta?.content === 'string' && choice.delta.content) {
      return choice.delta.content;
    }
    if (allowReasoningFallback) {
      if (typeof choice.message?.reasoning_content === 'string' && choice.message.reasoning_content) {
        return choice.message.reasoning_content;
      }
      if (typeof choice.message?.reasoning === 'string' && choice.message.reasoning) {
        return choice.message.reasoning;
      }
      if (typeof choice.delta?.reasoning_content === 'string' && choice.delta.reasoning_content) {
        return choice.delta.reasoning_content;
      }
    }
  }

  if (typeof obj.output_text === 'string' && obj.output_text) {
    return obj.output_text;
  }
  if (Array.isArray(obj.output)) {
    const outText = obj.output
      .flatMap((o) => o.content || [])
      .map((c) => (typeof c?.text === 'string' ? c.text : ''))
      .join('');
    if (outText) return outText;
  }

  if (Array.isArray(obj.candidates)) {
    const gemText = obj.candidates
      .flatMap((c) => c.content?.parts || [])
      .map((p) => (typeof p?.text === 'string' ? p.text : ''))
      .join('');
    if (gemText) return gemText;
  }

  return '';
}

function extractFromSSE(rawBody: string, allowReasoningFallback: boolean): string {
  const chunks: string[] = [];
  for (const rawLine of rawBody.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line.startsWith('data:')) continue;
    const payload = line.slice(5).trim();
    if (!payload || payload === '[DONE]') continue;
    try {
      const parsed = JSON.parse(payload);
      const part = extractFromObject(parsed, allowReasoningFallback);
      if (part) chunks.push(part);
    } catch {
      // Ignore non-JSON SSE lines
    }
  }
  return chunks.join('');
}

async function readStreamedResponse(
  response: Response,
  allowReasoningFallback: boolean,
  onProgress?: (charsReceived: number) => void
): Promise<{ text: string; rawFallback: string }> {
  if (!response.body) {
    const raw = await response.text();
    return { text: extractFromSSE(raw, allowReasoningFallback), rawFallback: raw };
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let rawAll = '';
  const chunks: string[] = [];
  let charCount = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const decoded = decoder.decode(value, { stream: true });
    rawAll += decoded;
    buffer += decoded;

    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      try {
        const parsed = JSON.parse(payload);
        const part = extractFromObject(parsed, allowReasoningFallback);
        if (part) {
          chunks.push(part);
          charCount += part.length;
          onProgress?.(charCount);
        }
      } catch {
        // Ignore partial or non-JSON line
      }
    }
  }

  if (buffer.trim().startsWith('data:')) {
    const payload = buffer.trim().slice(5).trim();
    if (payload && payload !== '[DONE]') {
      try {
        const parsed = JSON.parse(payload);
        const part = extractFromObject(parsed, allowReasoningFallback);
        if (part) chunks.push(part);
      } catch {
        // Ignore trailing incomplete line
      }
    }
  }

  let text = chunks.join('');
  // In case the gateway ignored stream:true and returned a single JSON object
  if (!text.trim() && rawAll.trim()) {
    try {
      const parsed = JSON.parse(rawAll);
      text = extractFromObject(parsed, allowReasoningFallback);
    } catch {
      // Not plain JSON
    }
  }

  return { text, rawFallback: rawAll };
}

interface CallOptions {
  maxTokens?: number;
  temperature?: number;
  allowReasoningFallback?: boolean;
  reasoningEffort?: 'minimal' | 'low';
  stream?: boolean;
  onProgress?: (charsReceived: number) => void;
}

async function performChatRequest(
  endpoint: string,
  apiKey: string,
  model: string,
  messages: Array<{ role: 'system' | 'user'; content: string }>,
  options: CallOptions,
  includeReasoningEffort: boolean
): Promise<Response> {
  const payload: Record<string, unknown> = {
    model,
    messages,
    stream: Boolean(options.stream),
    temperature: options.temperature ?? 0.7,
  };
  if (options.maxTokens) {
    payload.max_tokens = options.maxTokens;
  }
  if (includeReasoningEffort && options.reasoningEffort) {
    payload.reasoning_effort = options.reasoningEffort;
  }

  return fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(payload),
  });
}

async function callChatCompletions(
  settings: AISettings,
  messages: Array<{ role: 'system' | 'user'; content: string }>,
  options: CallOptions = {}
): Promise<{ text: string; latencyMs: number }> {
  const apiKey = settings.apiKey.trim();
  if (!apiKey) {
    throw new Error('API Key is missing.');
  }

  const endpoint = resolveChatCompletionsUrl(settings.apiUrl);
  const model = settings.model.trim() || DEFAULT_AI_SETTINGS.model;
  const useReasoning =
    Boolean(options.reasoningEffort) && supportsReasoningEffort(model, settings.apiUrl);

  const startedAt = performance.now();
  let response = await performChatRequest(
    endpoint,
    apiKey,
    model,
    messages,
    options,
    useReasoning
  );

  // Gracefully retry without reasoning_effort if a proxy/model rejects the parameter
  if (response.status === 400 && useReasoning) {
    const errPreview = await response.clone().text();
    if (/reasoning|unrecognized|unknown|unexpected|invalid argument/i.test(errPreview)) {
      response = await performChatRequest(endpoint, apiKey, model, messages, options, false);
    }
  }

  const contentType = response.headers.get('content-type') || '';
  const allowReasoning = Boolean(options.allowReasoningFallback);

  if (!response.ok) {
    const rawErr = await response.text();
    let errDetail = rawErr.slice(0, 240) || `HTTP ${response.status}`;
    try {
      const parsedErr = JSON.parse(rawErr) as ChatCompletionResponse;
      if (parsedErr?.error?.message) errDetail = parsedErr.error.message;
    } catch {
      // Keep raw snippet
    }
    throw new Error(`HTTP ${response.status}: ${errDetail}`);
  }

  if (options.stream && contentType.includes('text/event-stream')) {
    const { text, rawFallback } = await readStreamedResponse(
      response,
      allowReasoning,
      options.onProgress
    );
    const latencyMs = Math.round(performance.now() - startedAt);
    if (!text.trim()) {
      throw new Error(
        `Empty response received from model (HTTP ${response.status}, ${contentType}): ${rawFallback
          .trim()
          .slice(0, 220)}`
      );
    }
    return { text, latencyMs };
  }

  const rawBody = await response.text();
  const latencyMs = Math.round(performance.now() - startedAt);

  let parsed: unknown = null;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    // May be SSE or plain text
  }

  let text = parsed ? extractFromObject(parsed, allowReasoning) : '';
  if (!text.trim() && rawBody.includes('data:')) {
    text = extractFromSSE(rawBody, allowReasoning);
  }

  if (!text.trim()) {
    const finishReason =
      parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as ChatCompletionResponse).choices?.[0]?.finish_reason
        : undefined;
    if (finishReason === 'length') {
      throw new Error('Model hit token limit before producing text (finish_reason: length).');
    }
    const snippet = rawBody.trim().slice(0, 220);
    throw new Error(
      `Empty response received from model (HTTP ${response.status}${
        contentType ? `, ${contentType}` : ''
      })${snippet ? `: ${snippet}` : ''}`
    );
  }

  return { text, latencyMs };
}

export async function testOpenAICompatibleConnection(
  settings: AISettings
): Promise<{ latencyMs: number; reply: string }> {
  const { text, latencyMs } = await callChatCompletions(
    settings,
    [{ role: 'user', content: 'Reply OK' }],
    {
      temperature: 0,
      reasoningEffort: 'minimal',
      allowReasoningFallback: true,
    }
  );
  return { latencyMs, reply: text.trim().slice(0, 60) };
}

function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;

  try {
    return JSON.parse(candidate);
  } catch {
    const firstBrace = candidate.indexOf('{');
    const lastBrace = candidate.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('Could not parse valid JSON from AI response.');
  }
}

const VALID_TYPES = new Set<ItineraryItem['type']>([
  'activity',
  'food',
  'transport',
  'hotel',
  'other',
]);

function sanitizeItem(raw: unknown, prefix: string, index: number): ItineraryItem {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const rawType = typeof obj.type === 'string' ? obj.type.toLowerCase() : 'activity';
  const type: ItineraryItem['type'] = VALID_TYPES.has(rawType as ItineraryItem['type'])
    ? (rawType as ItineraryItem['type'])
    : 'activity';

  return {
    id: `${prefix}-${Date.now()}-${index}`,
    time: typeof obj.time === 'string' ? normalizeTime(obj.time) : '09:00',
    location:
      typeof obj.location === 'string' && obj.location.trim()
        ? obj.location.trim()
        : 'Activity',
    type,
    notes: typeof obj.notes === 'string' ? obj.notes.trim() : '',
    cost: typeof obj.cost === 'string' ? obj.cost.trim() : '',
    ...(typeof obj.link === 'string' && obj.link.trim() ? { link: obj.link.trim() } : {}),
  };
}

export interface GenerateTripParams {
  mode: 'full-trip' | 'single-day';
  destination: string;
  daysCount: number;
  startDate: string;
  preferences: string;
  locale: Locale;
  currentDayNumber?: number;
  currentDayTitle?: string;
  existingDayItems?: ItineraryItem[];
  onProgress?: (charsReceived: number) => void;
}

export async function generateTripWithAI(
  settings: AISettings,
  params: GenerateTripParams
): Promise<
  | { mode: 'full-trip'; title: string; location: string; days: DayPlan[] }
  | { mode: 'single-day'; dayTitle?: string; items: ItineraryItem[] }
> {
  const langInstruction =
    params.locale === 'zh-TW'
      ? 'Write all titles, locations (with local name if helpful), and notes in Traditional Chinese (正體中文).'
      : 'Write all titles, locations, and notes in English.';

  const systemPrompt = [
    'You are an expert travel itinerary planner.',
    'Respond ONLY with a valid JSON object (no markdown commentary outside JSON).',
    'Every item must use 24-hour HH:MM time format and one of these types: "activity", "food", "transport", "hotel", "other".',
    'Provide realistic travel pacing, local food recommendations, transit hints in notes, and realistic estimated costs with currency symbols.',
    langInstruction,
  ].join(' ');

  if (params.mode === 'single-day') {
    const existingList = (params.existingDayItems || [])
      .map((i) => `- ${i.time} ${i.location} (${i.type})`)
      .join('\n');

    const userPrompt = `Plan activities for Day ${params.currentDayNumber ?? 1} (${params.currentDayTitle || 'Day Plan'}) in "${params.destination}".
Preferences / instructions: ${params.preferences || 'Balanced sightseeing, local food, and smooth transit.'}
${existingList ? `Existing stops on this day (avoid duplicating them, complement them):\n${existingList}` : ''}

Return strictly this JSON structure:
{
  "dayTitle": "Short evocative theme for the day",
  "items": [
    {
      "time": "09:00",
      "location": "Place name",
      "type": "activity",
      "notes": "Helpful tip or transit note",
      "cost": "¥1000"
    }
  ]
}`;

    const { text } = await callChatCompletions(
      settings,
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      {
        temperature: 0.7,
        reasoningEffort: 'low',
        stream: true,
        onProgress: params.onProgress,
      }
    );

    const parsed = extractJsonObject(text) as Record<string, unknown>;
    const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
    if (rawItems.length === 0) {
      throw new Error('AI returned no itinerary items.');
    }

    const items = rawItems
      .map((item, idx) => sanitizeItem(item, 'ai-day', idx))
      .sort((a, b) => a.time.localeCompare(b.time));

    return {
      mode: 'single-day',
      dayTitle: typeof parsed.dayTitle === 'string' ? parsed.dayTitle.trim() : undefined,
      items,
    };
  }

  const startDateNote = params.startDate.trim()
    ? `Start date: ${params.startDate.trim()} (increment YYYY-MM-DD for each day).`
    : 'Use "Day 1", "Day 2", ... as date labels.';

  const userPrompt = `Create a ${params.daysCount}-day travel itinerary for "${params.destination}".
${startDateNote}
Preferences / style / budget: ${params.preferences || 'Classic highlights, authentic local food, practical transit.'}

Return strictly this JSON structure:
{
  "title": "Trip Title",
  "location": "${params.destination}",
  "days": [
    {
      "day": 1,
      "date": "${params.startDate.trim() || 'Day 1'}",
      "title": "Day Theme",
      "items": [
        {
          "time": "09:00",
          "location": "Place name",
          "type": "activity",
          "notes": "Brief tip and transit advice",
          "cost": "Free"
        }
      ]
    }
  ]
}`;

  const { text } = await callChatCompletions(
    settings,
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    {
      temperature: 0.7,
      reasoningEffort: 'low',
      stream: true,
      onProgress: params.onProgress,
    }
  );

  const parsed = extractJsonObject(text) as Record<string, unknown>;
  const rawDays = Array.isArray(parsed.days) ? parsed.days : [];
  if (rawDays.length === 0) {
    throw new Error('AI returned no days in the itinerary.');
  }

  const days: DayPlan[] = rawDays.map((rawDay, dayIdx) => {
    const d = (rawDay && typeof rawDay === 'object' ? rawDay : {}) as Record<string, unknown>;
    const rawItems = Array.isArray(d.items) ? d.items : [];
    const items = rawItems
      .map((item, itemIdx) => sanitizeItem(item, `ai-${dayIdx + 1}`, itemIdx))
      .sort((a, b) => a.time.localeCompare(b.time));

    return {
      day: dayIdx + 1,
      date:
        typeof d.date === 'string' && d.date.trim()
          ? d.date.trim()
          : `Day ${dayIdx + 1}`,
      title:
        typeof d.title === 'string' && d.title.trim()
          ? d.title.trim()
          : `Day ${dayIdx + 1}`,
      items,
    };
  });

  return {
    mode: 'full-trip',
    title:
      typeof parsed.title === 'string' && parsed.title.trim()
        ? parsed.title.trim()
        : `${params.destination} Trip`,
    location:
      typeof parsed.location === 'string' && parsed.location.trim()
        ? parsed.location.trim()
        : params.destination,
    days,
  };
}
