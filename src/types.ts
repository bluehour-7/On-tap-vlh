export interface ChapterInfo {
  id: number;
  title: string;
  shortTitle: string;
  description: string;
  count: number;
}

export interface Question {
  id: number;
  originalId: string;
  chapter: number;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number | null;
  answerLabelOverride?: string;
  explanation: string;
  memoryTip: string;
  missingImage?: boolean;
  answerDependsOnImage?: boolean;
  note?: string;
}

export interface QuestionStat {
  attempts: number;
  correctCount: number;
  wrongCount: number;
  correctStreak: number;
  lastAnsweredAt: number;
  lastWasCorrect: boolean;
}

export interface ExamChapterResult {
  chapter: number;
  total: number;
  correct: number;
}

export interface ExamResult {
  id: string;
  completedAt: number;
  durationSeconds: number;
  timeLimitMinutes: number;
  mode: 'balanced' | 'random';
  includedMissingImage: boolean;
  totalQuestions: number;
  gradedQuestions: number;
  correctCount: number;
  score10: number;
  percentage: number;
  chapterBreakdown: ExamChapterResult[];
  questionIds: number[];
  answers: Record<number, number | null>;
  wrongQuestionIds: number[];
}

export interface AppSettings {
  theme: 'light' | 'dark';
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  showAllAnswers: boolean;
  aiEnabled: boolean;
  sidebarPinned?: boolean;
  sidebarWidth?: number;
}

export interface ProgressData {
  version: number;
  stats: Record<number, QuestionStat>;
  wrongIds: number[];
  bookmarks: number[];
  masteredIds: number[];
  examHistory: ExamResult[];
  settings: AppSettings;
}

export type AppMode = 'practice' | 'exam' | 'flashcard' | 'stats';

export type PracticeFilter =
  | 'all'
  | 'wrong'
  | 'bookmarked'
  | 'missing-image'
  | 'unanswered';
