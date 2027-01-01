import { useCallback, useEffect, useState } from 'react';
import { AppSettings, ExamResult, ProgressData } from '../types';
import {
  createEmptyProgress,
  loadProgress,
  MAX_EXAM_HISTORY,
  sanitizeProgress,
  saveProgress,
} from '../utils/storage';

export function useProgress() {
  const [progress, setProgress] = useState<ProgressData>(() => loadProgress());
  const [storageError, setStorageError] = useState<'quota' | 'unknown' | null>(
    null
  );

  useEffect(() => {
    const res = saveProgress(progress);
    if (res.ok) {
      setStorageError(null);
    } else {
      setStorageError(res.reason);
    }
  }, [progress]);

  useEffect(() => {
    const root = document.documentElement;
    if (progress.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [progress.settings.theme]);

  const recordAnswer = useCallback(
    (questionId: number, isCorrect: boolean, options?: { autoClearStreak?: number }) => {
      const clearStreak = options?.autoClearStreak ?? 2;
      setProgress((prev) => {
        const current = prev.stats[questionId] ?? {
          attempts: 0,
          correctCount: 0,
          wrongCount: 0,
          correctStreak: 0,
          lastAnsweredAt: 0,
          lastWasCorrect: false,
        };

        const nextStreak = isCorrect ? current.correctStreak + 1 : 0;
        const nextStats = {
          ...prev.stats,
          [questionId]: {
            attempts: current.attempts + 1,
            correctCount: current.correctCount + (isCorrect ? 1 : 0),
            wrongCount: current.wrongCount + (isCorrect ? 0 : 1),
            correctStreak: nextStreak,
            lastAnsweredAt: Date.now(),
            lastWasCorrect: isCorrect,
          },
        };

        let nextWrong = [...prev.wrongIds];
        let nextMastered = [...prev.masteredIds];

        if (!isCorrect) {
          if (!nextWrong.includes(questionId)) {
            nextWrong.push(questionId);
          }
          nextMastered = nextMastered.filter((id) => id !== questionId);
        } else if (nextWrong.includes(questionId) && nextStreak >= clearStreak) {
          nextWrong = nextWrong.filter((id) => id !== questionId);
          if (!nextMastered.includes(questionId)) {
            nextMastered.push(questionId);
          }
        }

        return {
          ...prev,
          stats: nextStats,
          wrongIds: nextWrong,
          masteredIds: nextMastered,
        };
      });
    },
    []
  );

  const markAsMastered = useCallback((questionId: number) => {
    setProgress((prev) => ({
      ...prev,
      wrongIds: prev.wrongIds.filter((id) => id !== questionId),
      masteredIds: prev.masteredIds.includes(questionId)
        ? prev.masteredIds
        : [...prev.masteredIds, questionId],
    }));
  }, []);

  const toggleBookmark = useCallback((questionId: number) => {
    setProgress((prev) => {
      const exists = prev.bookmarks.includes(questionId);
      return {
        ...prev,
        bookmarks: exists
          ? prev.bookmarks.filter((id) => id !== questionId)
          : [...prev.bookmarks, questionId],
      };
    });
  }, []);

  const addExamResult = useCallback((result: ExamResult) => {
    setProgress((prev) => {
      const nextWrong = [...prev.wrongIds];
      const nextStats = { ...prev.stats };

      for (const qid of result.questionIds) {
        const chosen = result.answers[qid];
        if (chosen === null || chosen === undefined) continue;
        const isWrong = result.wrongQuestionIds.includes(qid);
        const current = nextStats[qid] ?? {
          attempts: 0,
          correctCount: 0,
          wrongCount: 0,
          correctStreak: 0,
          lastAnsweredAt: 0,
          lastWasCorrect: false,
        };
        const nextStreak = isWrong ? 0 : current.correctStreak + 1;
        nextStats[qid] = {
          attempts: current.attempts + 1,
          correctCount: current.correctCount + (isWrong ? 0 : 1),
          wrongCount: current.wrongCount + (isWrong ? 1 : 0),
          correctStreak: nextStreak,
          lastAnsweredAt: result.completedAt,
          lastWasCorrect: !isWrong,
        };
        if (isWrong && !nextWrong.includes(qid)) {
          nextWrong.push(qid);
        }
      }

      return {
        ...prev,
        stats: nextStats,
        wrongIds: nextWrong,
        examHistory: [result, ...prev.examHistory].slice(0, MAX_EXAM_HISTORY),
      };
    });
  }, []);

  const deleteExamResult = useCallback((examId: string) => {
    setProgress((prev) => ({
      ...prev,
      examHistory: prev.examHistory.filter((item) => item.id !== examId),
    }));
  }, []);

  const restoreExamResult = useCallback((item: ExamResult, index: number) => {
    setProgress((prev) => {
      if (prev.examHistory.some((entry) => entry.id === item.id)) return prev;
      const next = [...prev.examHistory];
      const safeIndex = Math.max(0, Math.min(index, next.length));
      next.splice(safeIndex, 0, item);
      return {
        ...prev,
        examHistory: next.slice(0, MAX_EXAM_HISTORY),
      };
    });
  }, []);

  const clearExamHistory = useCallback(() => {
    setProgress((prev) => ({
      ...prev,
      examHistory: [],
    }));
  }, []);

  const dismissStorageError = useCallback(() => {
    setStorageError(null);
  }, []);

  const resetWrongQuestions = useCallback((questionIds: number[]) => {
    const idSet = new Set(questionIds);
    if (idSet.size === 0) return;
    setProgress((prev) => {
      const nextStats = { ...prev.stats };
      for (const qid of idSet) {
        delete nextStats[qid];
      }
      const nextMastered = prev.masteredIds.filter((id) => !idSet.has(id));
      const nextWrong = [...prev.wrongIds];
      for (const qid of idSet) {
        if (!nextWrong.includes(qid)) {
          nextWrong.push(qid);
        }
      }
      return {
        ...prev,
        stats: nextStats,
        masteredIds: nextMastered,
        wrongIds: nextWrong,
      };
    });
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setProgress((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
      },
    }));
  }, []);

  const resetProgress = useCallback(() => {
    setProgress((prev) => ({
      ...createEmptyProgress(),
      settings: {
        ...createEmptyProgress().settings,
        theme: prev.settings.theme,
      },
    }));
  }, []);

  const importProgress = useCallback((rawJson: string): boolean => {
    try {
      const parsed = JSON.parse(rawJson);
      if (!parsed || typeof parsed !== 'object') return false;
      setProgress(sanitizeProgress(parsed));
      return true;
    } catch {
      return false;
    }
  }, []);

  return {
    progress,
    storageError,
    dismissStorageError,
    recordAnswer,
    markAsMastered,
    resetWrongQuestions,
    toggleBookmark,
    addExamResult,
    deleteExamResult,
    restoreExamResult,
    clearExamHistory,
    updateSettings,
    resetProgress,
    importProgress,
  };
}
