export type TutorRole = 'user' | 'assistant';

export interface TheoryTutorMessage {
  id: string;
  role: TutorRole;
  content: string;
  createdAtIso: string;
  model?: string;
}

export interface TheoryTutorThread {
  id: string;
  theoryId: string;
  theoryCode: string;
  theoryTitle: string;
  symbol: string;
  title: string;
  messages: TheoryTutorMessage[];
  updatedAtIso: string;
}

const TUTOR_STORAGE_KEY = 'wealthrio_theory_tutor_threads_v1';
const MAX_LOCAL_THREADS = 25;
const MAX_MESSAGES_PER_THREAD = 24;
const MAX_MESSAGES_JSON_CHARS = 58_000;

export function sanitizeTutorId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  return cleaned || `tutor-${Date.now()}`;
}

export function serializeTutorMessagesSafe(messages: TheoryTutorMessage[]): {
  messagesJson: string;
  keptMessages: TheoryTutorMessage[];
} {
  let slice = messages.slice(-MAX_MESSAGES_PER_THREAD).map((m) => ({
    id: String(m.id || '').slice(0, 64),
    role: (m.role === 'assistant' ? 'assistant' : 'user') as TutorRole,
    content: String(m.content || '').slice(0, 8000),
    createdAtIso: String(m.createdAtIso || new Date().toISOString()).slice(0, 40),
    ...(m.model ? { model: String(m.model).slice(0, 64) } : {}),
  }));

  let json = JSON.stringify(slice);
  while (json.length > MAX_MESSAGES_JSON_CHARS && slice.length > 1) {
    slice = slice.slice(1);
    json = JSON.stringify(slice);
  }
  if (json.length > MAX_MESSAGES_JSON_CHARS && slice.length === 1) {
    slice = [
      {
        ...slice[0],
        content: slice[0].content.slice(0, 40_000),
      },
    ];
    json = JSON.stringify(slice);
  }
  return { messagesJson: json, keptMessages: slice };
}

export function parseTutorMessagesSafe(rawJson: unknown): TheoryTutorMessage[] {
  if (typeof rawJson !== 'string' || !rawJson.trim()) return [];
  try {
    const parsed = JSON.parse(rawJson) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item, idx) => ({
        id: typeof item.id === 'string' && item.id ? item.id : `msg-${idx}`,
        role: (item.role === 'assistant' ? 'assistant' : 'user') as TutorRole,
        content: typeof item.content === 'string' ? item.content : '',
        createdAtIso:
          typeof item.createdAtIso === 'string' && item.createdAtIso
            ? item.createdAtIso
            : new Date().toISOString(),
        ...(typeof item.model === 'string' && item.model ? { model: item.model } : {}),
      }))
      .filter((m) => m.content.trim().length > 0)
      .slice(-MAX_MESSAGES_PER_THREAD);
  } catch {
    return [];
  }
}

export function loadLocalTutorThreads(): TheoryTutorThread[] {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(TUTOR_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is TheoryTutorThread =>
        Boolean(item && typeof item === 'object' && typeof (item as TheoryTutorThread).id === 'string')
      )
      .sort((a, b) => Date.parse(b.updatedAtIso) - Date.parse(a.updatedAtIso))
      .slice(0, MAX_LOCAL_THREADS);
  } catch {
    return [];
  }
}

export function saveLocalTutorThreads(threads: TheoryTutorThread[]): void {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return;
  }
  try {
    const bounded = [...threads]
      .sort((a, b) => Date.parse(b.updatedAtIso) - Date.parse(a.updatedAtIso))
      .slice(0, MAX_LOCAL_THREADS);
    window.localStorage.setItem(TUTOR_STORAGE_KEY, JSON.stringify(bounded));
  } catch {
    // Ignore quota failures silently
  }
}

export function mergeTutorThreads(
  local: TheoryTutorThread[],
  cloud: TheoryTutorThread[]
): TheoryTutorThread[] {
  const byId = new Map<string, TheoryTutorThread>();
  for (const t of [...local, ...cloud]) {
    const prev = byId.get(t.id);
    if (!prev) {
      byId.set(t.id, t);
      continue;
    }
    const prevTime = Date.parse(prev.updatedAtIso) || 0;
    const nextTime = Date.parse(t.updatedAtIso) || 0;
    if (nextTime > prevTime || (nextTime === prevTime && t.messages.length > prev.messages.length)) {
      byId.set(t.id, t);
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => Date.parse(b.updatedAtIso) - Date.parse(a.updatedAtIso))
    .slice(0, MAX_LOCAL_THREADS);
}

export function upsertTutorThread(
  threads: TheoryTutorThread[],
  nextThread: TheoryTutorThread
): TheoryTutorThread[] {
  const without = threads.filter((t) => t.id !== nextThread.id);
  return [nextThread, ...without]
    .sort((a, b) => Date.parse(b.updatedAtIso) - Date.parse(a.updatedAtIso))
    .slice(0, MAX_LOCAL_THREADS);
}

export function removeTutorThread(
  threads: TheoryTutorThread[],
  threadId: string
): TheoryTutorThread[] {
  return threads.filter((t) => t.id !== threadId);
}
