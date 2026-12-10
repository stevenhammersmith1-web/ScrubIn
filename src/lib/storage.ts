// Device-local storage. Every access is wrapped in try/catch: private browsing and full storage must not crash the app.
const PREFIX = 'scrubin.v1.';

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function save<T>(key: string, value: T): boolean {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function ownKeys(): string[] {
  try {
    return Object.keys(localStorage).filter((k) => k.startsWith(PREFIX));
  } catch {
    return [];
  }
}

export interface ExportFile {
  app: 'scrub-in';
  version: 1;
  exportedAt: string;
  data: Record<string, unknown>;
}

export function exportAll(): ExportFile {
  const data: Record<string, unknown> = {};
  for (const k of ownKeys()) data[k.slice(PREFIX.length)] = load(k.slice(PREFIX.length), null);
  return { app: 'scrub-in', version: 1, exportedAt: new Date().toISOString(), data };
}

export function importAll(file: unknown): { ok: true } | { ok: false; error: string } {
  const f = file as Partial<ExportFile>;
  if (!f || f.app !== 'scrub-in' || f.version !== 1 || typeof f.data !== 'object' || f.data === null)
    return { ok: false, error: 'This is not a Scrub In export file.' };
  for (const [k, v] of Object.entries(f.data)) if (!save(k, v)) return { ok: false, error: 'Could not write to device storage.' };
  return { ok: true };
}

export function resetAll(): void {
  try {
    for (const k of ownKeys()) localStorage.removeItem(k);
  } catch {
    /* nothing to do */
  }
}
