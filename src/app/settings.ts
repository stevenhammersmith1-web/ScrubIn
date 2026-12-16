import { useEffect, useState } from 'preact/hooks';
import { load, save } from '../lib/storage';
import { PRECEPTOR_EMAIL } from './config';

export interface Settings {
  studentName: string;
  school: string; // PA program the student is from
  preceptorEmail: string;
  startDate: string | null; // YYYY-MM-DD
  theme: 'system' | 'light' | 'dark';
  textSize: 'normal' | 'large' | 'larger';
  disclaimerAccepted: boolean;
  setupDone: boolean; // first-time screen (name, school, start date) finished
}

const DEFAULTS: Settings = {
  studentName: '', school: '', preceptorEmail: PRECEPTOR_EMAIL, startDate: null, theme: 'system', textSize: 'normal', disclaimerAccepted: false, setupDone: false,
};
// A blank saved email falls back to the configured preceptor address.
const fromStorage = (): Settings => {
  const s = { ...DEFAULTS, ...load<Partial<Settings>>('settings', {}) };
  return s.preceptorEmail.trim() ? s : { ...s, preceptorEmail: PRECEPTOR_EMAIL };
};
let current: Settings = fromStorage();
const listeners = new Set<(s: Settings) => void>();

export function getSettings(): Settings {
  return current;
}

export function updateSettings(patch: Partial<Settings>): void {
  current = { ...current, ...patch };
  save('settings', current);
  applyToDocument(current);
  listeners.forEach((l) => l(current));
}

export function reloadSettings(): void {
  current = fromStorage();
  applyToDocument(current);
  listeners.forEach((l) => l(current));
}

export function useSettings(): Settings {
  const [s, set] = useState(current);
  useEffect(() => {
    listeners.add(set);
    return () => void listeners.delete(set);
  }, []);
  return s;
}

export function applyToDocument(s: Settings = current): void {
  const root = document.documentElement;
  if (s.theme === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', s.theme);
  root.setAttribute('data-text', s.textSize);
}
