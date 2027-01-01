import rawQuestions from './questions.json';
import { CHAPTERS } from './chapters';
import { ChapterInfo, Question } from '../types';

export { CHAPTERS };

export const QUESTIONS: Question[] = rawQuestions as Question[];

export const QUESTIONS_BY_ID: Record<number, Question> = Object.fromEntries(
  QUESTIONS.map((q) => [q.id, q])
);

export const CHAPTERS_BY_ID: Record<number, ChapterInfo> = Object.fromEntries(
  CHAPTERS.map((c) => [c.id, c])
);

export const MISSING_IMAGE_IDS: number[] = QUESTIONS.filter(
  (q) => q.missingImage
).map((q) => q.id);

export const GRADABLE_QUESTIONS: Question[] = QUESTIONS.filter(
  (q) => q.correctIndex !== null
);
