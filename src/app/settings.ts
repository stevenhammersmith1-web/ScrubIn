import { useEffect, useState } from 'preact/hooks';
import { load, save } from '../lib/storage';
import { PRECEPTOR_EMAIL } from './config';

export interface Settings {
  studentName: string;
  preceptorEmail: string;
  startDate: string | null; // YYYY-MM-DD
  theme: 'system' | 'light' | 'dark';
  textSize: 'normal' | 'large' | 'larger';
  disclaimerAccepted: boolean;
}

const DEFAULTS: Settings = { studentName: '', preceptorEmail: PRECEPTOR_EMAIL, startDate: null, theme: 'system', textSize: 'normal', disclaimerAccepted: false };
let current: Settings = { ...DEFAULTS, ...load<Partial<Settings>>('settings', {}) };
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
  current = { ...DEFAULTS, ...load<Partial<Settings>>('settings', {}) };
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
