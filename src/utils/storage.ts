import { AppSettings, ProgressData } from '../types';

export const STORAGE_KEY = 'vat_lieu_hoc_progress_v1';
export const MAX_EXAM_HISTORY = 30;

export const SIDEBAR_MIN_WIDTH = 200;
export const SIDEBAR_MAX_WIDTH = 400;
export const SIDEBAR_DEFAULT_WIDTH = 256;

export function clampSidebarWidth(value: unknown): number {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return SIDEBAR_DEFAULT_WIDTH;
  }
  return Math.round(
    Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, value))
  );
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  shuffleQuestions: false,
  shuffleOptions: false,
  showAllAnswers: false,
  aiEnabled: true,
  sidebarPinned: false,
  sidebarWidth: SIDEBAR_DEFAULT_WIDTH,
};

export function createEmptyProgress(): ProgressData {
  return {
    version: 1,
    stats: {},
    wrongIds: [],
    bookmarks: [],
    masteredIds: [],
    examHistory: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function loadProgress(): ProgressData {
  if (typeof window === 'undefined') return createEmptyProgress();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const prefersDark = window.matchMedia?.(
        '(prefers-color-scheme: dark)'
      ).matches;
      const initial = createEmptyProgress();
      if (prefersDark) initial.settings.theme = 'dark';
      return initial;
    }
    const parsed = JSON.parse(raw);
    return sanitizeProgress(parsed);
  } catch {
    return createEmptyProgress();
  }
}

export type SaveProgressResult =
  | { ok: true }
  | { ok: false; reason: 'quota' | 'unknown' };

export function saveProgress(data: ProgressData): SaveProgressResult {
  if (typeof window === 'undefined') return { ok: true };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return { ok: true };
  } catch (err) {
    const isQuotaError =
      err instanceof DOMException &&
      (err.name === 'QuotaExceededError' ||
        err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
        err.code === 22);
    return { ok: false, reason: isQuotaError ? 'quota' : 'unknown' };
  }
}

export function sanitizeProgress(input: unknown): ProgressData {
  const base = createEmptyProgress();
  if (!input || typeof input !== 'object') return base;
  const obj = input as Record<string, unknown>;

  if (obj.stats && typeof obj.stats === 'object') {
    base.stats = obj.stats as ProgressData['stats'];
  }
  if (Array.isArray(obj.wrongIds)) {
    base.wrongIds = [...new Set(obj.wrongIds.filter((n): n is number => typeof n === 'number'))];
  }
  if (Array.isArray(obj.bookmarks)) {
    base.bookmarks = [...new Set(obj.bookmarks.filter((n): n is number => typeof n === 'number'))];
  }
  if (Array.isArray(obj.masteredIds)) {
    base.masteredIds = [...new Set(obj.masteredIds.filter((n): n is number => typeof n === 'number'))];
  }
  if (Array.isArray(obj.examHistory)) {
    base.examHistory = obj.examHistory.slice(
      0,
      MAX_EXAM_HISTORY
    ) as ProgressData['examHistory'];
  }
  if (obj.settings && typeof obj.settings === 'object') {
    const s = obj.settings as Partial<AppSettings>;
    base.settings = {
      theme: s.theme === 'dark' ? 'dark' : 'light',
      shuffleQuestions: Boolean(s.shuffleQuestions),
      shuffleOptions: Boolean(s.shuffleOptions),
      showAllAnswers: Boolean(s.showAllAnswers),
      aiEnabled: s.aiEnabled !== false,
      sidebarPinned: Boolean(s.sidebarPinned),
      sidebarWidth: clampSidebarWidth(s.sidebarWidth),
    };
  }
  return base;
}

export function exportProgressToJson(data: ProgressData): void {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const dateStr = new Date().toISOString().slice(0, 10);
  const a = document.createElement('a');
  a.href = url;
  a.download = `vat-lieu-hoc-tien-do-${dateStr}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
