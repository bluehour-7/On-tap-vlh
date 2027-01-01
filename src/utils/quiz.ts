import { CHAPTERS } from '../data/questions';
import { Question } from '../types';

export interface DisplayOption {
  displayIndex: number;
  label: string;
  originalIndex: number;
  text: string;
}

export const OPTION_LABELS = ['A', 'B', 'C', 'D'] as const;

export function shuffleArray<T>(items: T[], seed?: number): T[] {
  const arr = [...items];
  let rng = seed !== undefined ? mulberry32(seed) : Math.random;
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function mulberry32(a: number): () => number {
  let t = a >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function getDisplayOptions(
  question: Question,
  shouldShuffle: boolean,
  shuffleSeed: number
): DisplayOption[] {
  const indices = [0, 1, 2, 3];
  const ordered = shouldShuffle
    ? shuffleArray(indices, shuffleSeed * 9973 + question.id * 31)
    : indices;

  return ordered.map((originalIndex, displayIndex) => ({
    displayIndex,
    label: OPTION_LABELS[displayIndex],
    originalIndex,
    text: question.options[originalIndex],
  }));
}

export function normalizeSearchText(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/₃/g, '3')
    .replace(/₂/g, '2')
    .replace(/²/g, '2')
    .replace(/³/g, '3')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchesSearch(question: Question, rawQuery: string): boolean {
  const q = normalizeSearchText(rawQuery);
  if (!q) return true;

  const haystack = normalizeSearchText(
    [
      `cau ${question.id}`,
      question.originalId,
      question.prompt,
      ...question.options,
      question.explanation,
      question.memoryTip,
      question.note ?? '',
    ].join(' ')
  );

  return haystack.includes(q);
}

export function generateMockExam(
  allQuestions: Question[],
  options: {
    targetCount?: number;
    mode: 'balanced' | 'random';
    includeMissingImage: boolean;
  }
): Question[] {
  const targetCount = options.targetCount ?? 40;
  const pool = options.includeMissingImage
    ? allQuestions
    : allQuestions.filter((q) => !q.missingImage);

  if (options.mode === 'random' || pool.length <= targetCount) {
    return shuffleArray(pool).slice(0, Math.min(targetCount, pool.length));
  }

  // Proportional stratified sampling across the 8 chapters
  const byChapter = new Map<number, Question[]>();
  for (const ch of CHAPTERS) {
    byChapter.set(
      ch.id,
      shuffleArray(pool.filter((q) => q.chapter === ch.id))
    );
  }

  const totalPool = pool.length;
  const quotas: { id: number; quota: number; remainder: number; max: number }[] =
    CHAPTERS.map((ch) => {
      const avail = byChapter.get(ch.id)?.length ?? 0;
      const exact = (avail / totalPool) * targetCount;
      const base = avail > 0 ? Math.max(1, Math.floor(exact)) : 0;
      return {
        id: ch.id,
        quota: Math.min(base, avail),
        remainder: exact - Math.floor(exact),
        max: avail,
      };
    });

  let sum = quotas.reduce((acc, q) => acc + q.quota, 0);

  if (sum < targetCount) {
    const sorted = [...quotas].sort((a, b) => b.remainder - a.remainder);
    let idx = 0;
    while (sum < targetCount) {
      const item = sorted[idx % sorted.length];
      if (item.quota < item.max) {
        item.quota += 1;
        sum += 1;
      }
      idx += 1;
      if (idx > targetCount * 4) break;
    }
  } else if (sum > targetCount) {
    const sorted = [...quotas].sort((a, b) => b.quota - a.quota);
    let idx = 0;
    while (sum > targetCount) {
      const item = sorted[idx % sorted.length];
      if (item.quota > 1) {
        item.quota -= 1;
        sum -= 1;
      }
      idx += 1;
      if (idx > targetCount * 4) break;
    }
  }

  const picked: Question[] = [];
  for (const q of quotas) {
    const chQuestions = byChapter.get(q.id) ?? [];
    picked.push(...chQuestions.slice(0, q.quota));
  }

  return shuffleArray(picked).slice(0, targetCount);
}

export function formatTimer(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatDateTime(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return '';
  }
}
