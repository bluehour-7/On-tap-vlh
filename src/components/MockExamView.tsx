import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  List,
  Play,
  RotateCcw,
  Send,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { CHAPTERS, QUESTIONS, QUESTIONS_BY_ID } from '../data/questions';
import { ExamChapterResult, ExamResult, Question } from '../types';
import {
  formatDateTime,
  formatTimer,
  generateMockExam,
  getDisplayOptions,
} from '../utils/quiz';
import { ConfirmModal } from './ConfirmModal';
import { QuestionCard } from './QuestionCard';

interface MockExamViewProps {
  shuffleOptions: boolean;
  onSaveExamResult: (result: ExamResult) => void;
  onReviewWrongQuestions: (wrongIds: number[], title: string) => void;
  examHistory: ExamResult[];
  onDeleteExamResult?: (examId: string) => void;
  onRestoreExamResult?: (item: ExamResult, index: number) => void;
  onClearExamHistory?: () => void;
  bookmarks?: number[];
  onToggleBookmark?: (questionId: number) => void;
}

type ExamPhase = 'setup' | 'running' | 'result';

function getExamReviewTileMeta(
  question: Question,
  chosen: number | null | undefined
): { cls: string; statusText: string } {
  if (question.correctIndex === null) {
    return {
      cls: 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
      statusText: 'Thiếu hình gốc',
    };
  }

  if (chosen === null || chosen === undefined) {
    return {
      cls: 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700',
      statusText: 'Chưa làm',
    };
  }

  return chosen === question.correctIndex
    ? {
        cls: 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
        statusText: 'Đúng',
      }
    : {
        cls: 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
        statusText: 'Sai',
      };
}

export const MockExamView: React.FC<MockExamViewProps> = ({
  shuffleOptions,
  onSaveExamResult,
  onReviewWrongQuestions,
  examHistory,
  onDeleteExamResult,
  onRestoreExamResult,
  onClearExamHistory,
  bookmarks = [],
  onToggleBookmark,
}) => {
  const [phase, setPhase] = useState<ExamPhase>('setup');
  const [examMode, setExamMode] = useState<'balanced' | 'random'>('balanced');
  const [timeLimitMinutes, setTimeLimitMinutes] = useState(45);
  const [includeMissingImage, setIncludeMissingImage] = useState(false);

  const [examQuestions, setExamQuestions] = useState<Question[]>([]);
  const [examSeed, setExamSeed] = useState(1);
  const [answers, setAnswers] = useState<Record<number, number | null>>({});
  const [flaggedIds, setFlaggedIds] = useState<number[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState(45 * 60);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [confirmClearHistoryOpen, setConfirmClearHistoryOpen] = useState(false);
  const [deletedEntry, setDeletedEntry] = useState<{
    item: ExamResult;
    index: number;
  } | null>(null);
  const [lastResult, setLastResult] = useState<ExamResult | null>(null);
  const [showFullReview, setShowFullReview] = useState(false);
  const [activeReviewIndex, setActiveReviewIndex] = useState(0);
  const [highlightReviewIndex, setHighlightReviewIndex] = useState<number | null>(null);
  const [mobileReviewPaletteOpen, setMobileReviewPaletteOpen] = useState(false);

  const startTimeRef = useRef<number>(0);
  const submittedRef = useRef(false);
  const highlightTimerRef = useRef<number | null>(null);
  const isJumpingRef = useRef(false);
  const jumpTimerRef = useRef<number | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
      if (jumpTimerRef.current !== null) {
        window.clearTimeout(jumpTimerRef.current);
      }
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
      }
    };
  }, []);

  const handleDeleteSingleHistory = (item: ExamResult, index: number) => {
    if (!onDeleteExamResult) return;
    onDeleteExamResult(item.id);
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
    }
    setDeletedEntry({ item, index });
    undoTimerRef.current = window.setTimeout(() => {
      setDeletedEntry(null);
      undoTimerRef.current = null;
    }, 5000);
  };

  const handleUndoDeleteHistory = () => {
    if (!deletedEntry || !onRestoreExamResult) return;
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    onRestoreExamResult(deletedEntry.item, deletedEntry.index);
    setDeletedEntry(null);
  };

  const handleConfirmClearHistory = () => {
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setDeletedEntry(null);
    onClearExamHistory?.();
    setConfirmClearHistoryOpen(false);
  };

  // Track which review card is currently visible while scrolling
  useEffect(() => {
    if (phase !== 'result' || !showFullReview || !lastResult) return;

    const nodes = Array.from(
      document.querySelectorAll<HTMLElement>('[data-review-idx]')
    );
    if (nodes.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (isJumpingRef.current) return;
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (a, b) =>
              a.boundingClientRect.top - b.boundingClientRect.top
          );
        if (visible.length > 0) {
          const idx = Number(visible[0].target.getAttribute('data-review-idx'));
          if (!Number.isNaN(idx)) setActiveReviewIndex(idx);
        }
      },
      { rootMargin: '-10% 0px -65% 0px', threshold: 0.05 }
    );

    for (const node of nodes) observer.observe(node);
    return () => observer.disconnect();
  }, [phase, showFullReview, lastResult]);

  const handleJumpToReviewQuestion = useCallback((idx: number) => {
    setActiveReviewIndex(idx);
    setMobileReviewPaletteOpen(false);
    isJumpingRef.current = true;

    const el = document.getElementById(`exam-review-q-${idx}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    if (jumpTimerRef.current !== null) {
      window.clearTimeout(jumpTimerRef.current);
    }

    setHighlightReviewIndex(idx);
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightReviewIndex(null);
      highlightTimerRef.current = null;
    }, 1100);
    jumpTimerRef.current = window.setTimeout(() => {
      isJumpingRef.current = false;
      jumpTimerRef.current = null;
    }, 650);
  }, []);

  const finalizeExam = useCallback(() => {
    if (submittedRef.current) return;
    submittedRef.current = true;

    const elapsedSeconds = Math.max(
      1,
      Math.round((Date.now() - startTimeRef.current) / 1000)
    );

    const byChapter = new Map<number, { total: number; correct: number }>();
    let gradedQuestions = 0;
    let correctCount = 0;
    const wrongQuestionIds: number[] = [];

    for (const q of examQuestions) {
      if (q.correctIndex === null) continue;
      gradedQuestions += 1;
      const chosen = answers[q.id];
      const isRight = chosen !== null && chosen !== undefined && chosen === q.correctIndex;
      if (isRight) {
        correctCount += 1;
      } else {
        wrongQuestionIds.push(q.id);
      }

      const stat = byChapter.get(q.chapter) ?? { total: 0, correct: 0 };
      stat.total += 1;
      if (isRight) stat.correct += 1;
      byChapter.set(q.chapter, stat);
    }

    const chapterBreakdown: ExamChapterResult[] = CHAPTERS.map((ch) => {
      const stat = byChapter.get(ch.id);
      return {
        chapter: ch.id,
        total: stat?.total ?? 0,
        correct: stat?.correct ?? 0,
      };
    }).filter((item) => item.total > 0);

    const percentage =
      gradedQuestions > 0 ? Math.round((correctCount / gradedQuestions) * 100) : 0;
    const score10 =
      gradedQuestions > 0
        ? Math.round((correctCount / gradedQuestions) * 100) / 10
        : 0;

    const result: ExamResult = {
      id: `exam-${Date.now()}`,
      completedAt: Date.now(),
      durationSeconds: elapsedSeconds,
      timeLimitMinutes,
      mode: examMode,
      includedMissingImage: includeMissingImage,
      totalQuestions: examQuestions.length,
      gradedQuestions,
      correctCount,
      score10,
      percentage,
      chapterBreakdown,
      questionIds: examQuestions.map((q) => q.id),
      answers: { ...answers },
      wrongQuestionIds,
    };

    setLastResult(result);
    onSaveExamResult(result);
    setConfirmSubmitOpen(false);
    setShowFullReview(false);
    setActiveReviewIndex(0);
    setHighlightReviewIndex(null);
    setMobileReviewPaletteOpen(false);
    setPhase('result');
  }, [
    examQuestions,
    answers,
    timeLimitMinutes,
    examMode,
    includeMissingImage,
    onSaveExamResult,
  ]);

  // Countdown timer
  useEffect(() => {
    if (phase !== 'running') return;
    const id = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (phase === 'running' && remainingSeconds === 0) {
      finalizeExam();
    }
  }, [phase, remainingSeconds, finalizeExam]);

  const startExam = () => {
    const picked = generateMockExam(QUESTIONS, {
      targetCount: 40,
      mode: examMode,
      includeMissingImage,
    });
    const initAnswers: Record<number, number | null> = {};
    for (const q of picked) initAnswers[q.id] = null;

    setExamQuestions(picked);
    setExamSeed((s) => s + 1);
    setAnswers(initAnswers);
    setFlaggedIds([]);
    setCurrentIndex(0);
    setRemainingSeconds(timeLimitMinutes * 60);
    startTimeRef.current = Date.now();
    submittedRef.current = false;
    setPhase('running');
  };

  const activeQuestion = examQuestions[currentIndex] ?? null;
  const activeDisplayOptions = useMemo(() => {
    if (!activeQuestion) return [];
    return getDisplayOptions(activeQuestion, shuffleOptions, examSeed);
  }, [activeQuestion, shuffleOptions, examSeed]);

  const answeredCount = useMemo(
    () =>
      examQuestions.filter(
        (q) => answers[q.id] !== null && answers[q.id] !== undefined
      ).length,
    [examQuestions, answers]
  );

  const isLowTime = phase === 'running' && remainingSeconds <= 5 * 60;

  // SETUP SCREEN
  if (phase === 'setup') {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Thi thử 40 câu có bấm giờ
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Mô phỏng phòng thi thật: ẩn đáp án và giải thích cho đến khi nộp bài. Hết giờ hệ thống tự động chấm điểm và phân tích kết quả theo từng chương.
          </p>

          <div className="mt-6 space-y-5 border-t border-slate-100 pt-6 dark:border-slate-800">
            {/* Distribution mode */}
            <div>
              <label className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                Cách lấy 40 câu hỏi
              </label>
              <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setExamMode('balanced')}
                  className={`rounded-lg border p-4 text-left transition-colors ${
                    examMode === 'balanced'
                      ? 'border-sky-600 bg-sky-50/70 dark:border-sky-500 dark:bg-sky-950/40'
                      : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/40 dark:hover:bg-slate-800'
                  }`}
                >
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Cân bằng theo 8 chương
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    Phân bổ theo tỷ trọng câu hỏi từng chương (ưu tiên phủ đều cả 8 chương).
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setExamMode('random')}
                  className={`rounded-lg border p-4 text-left transition-colors ${
                    examMode === 'random'
                      ? 'border-sky-600 bg-sky-50/70 dark:border-sky-500 dark:bg-sky-950/40'
                      : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/40 dark:hover:bg-slate-800'
                  }`}
                >
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Ngẫu nhiên thuần
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    Rút hoàn toàn ngẫu nhiên 40 câu từ ngân hàng đề.
                  </p>
                </button>
              </div>
            </div>

            {/* Duration selector */}
            <div>
              <label className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                Thời gian làm bài
              </label>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {[30, 40, 45, 50, 60].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setTimeLimitMinutes(mins)}
                    className={`h-10 rounded-lg border px-4 text-sm font-medium tabular-nums transition-colors ${
                      timeLimitMinutes === mins
                        ? 'border-sky-600 bg-sky-700 text-white dark:border-sky-500 dark:bg-sky-600'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {mins} phút
                  </button>
                ))}
              </div>
            </div>

            {/* Missing image toggle */}
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700/80 dark:bg-slate-800/40">
              <input
                type="checkbox"
                checked={includeMissingImage}
                onChange={(e) => setIncludeMissingImage(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
              />
              <span className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                <strong className="font-semibold text-slate-900 dark:text-slate-100">
                  Bao gồm câu gắn nhãn [Thiếu hình gốc] (Câu 5, 6, 13, 39)
                </strong>
                <br />
                Khuyến nghị bỏ chọn khi thi thử để 40/40 câu đều có đáp án đối chiếu rõ ràng (Câu 5 và Câu 39 phụ thuộc hình gốc LMS nên không tính vào điểm).
              </span>
            </label>
          </div>

          <div className="mt-7 flex flex-wrap items-center justify-between gap-4">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Nguồn câu hỏi khả dụng: {includeMissingImage ? QUESTIONS.length : QUESTIONS.filter((q) => !q.missingImage).length} câu
            </span>
            <button
              type="button"
              onClick={startExam}
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-sky-700 px-6 text-sm font-semibold text-white transition-colors hover:bg-sky-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:bg-sky-600 dark:hover:bg-sky-500 whitespace-nowrap shrink-0"
            >
              <Play className="h-4 w-4" />
              <span>Bắt đầu thi thử</span>
            </button>
          </div>
        </div>

        {/* Recent attempts management */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900 tabular-nums dark:text-slate-100">
              Các lần thi gần đây ({examHistory.length})
            </h3>
            {examHistory.length > 0 && onClearExamHistory && (
              <button
                type="button"
                onClick={() => setConfirmClearHistoryOpen(true)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-rose-700 transition-colors hover:border-rose-300 hover:bg-rose-50 dark:border-slate-700 dark:bg-slate-800 dark:text-rose-300 dark:hover:border-rose-800 dark:hover:bg-rose-950/50 whitespace-nowrap shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Xóa toàn bộ lịch sử</span>
              </button>
            )}
          </div>

          {deletedEntry && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200">
              <span>
                Đã xóa lần thi{' '}
                <strong className="tabular-nums">
                  {deletedEntry.item.score10.toFixed(1)} điểm
                </strong>{' '}
                ({formatDateTime(deletedEntry.item.completedAt)}).
              </span>
              {onRestoreExamResult && (
                <button
                  type="button"
                  onClick={handleUndoDeleteHistory}
                  className="inline-flex items-center gap-1 font-semibold text-sky-700 hover:underline dark:text-sky-400 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Hoàn tác</span>
                </button>
              )}
            </div>
          )}

          {examHistory.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              Chưa có lịch sử thi thử nào được lưu (hệ thống lưu tối đa 30 lần thi gần nhất).
            </p>
          ) : (
            <div className="mt-3 max-h-80 overflow-y-auto no-scrollbar divide-y divide-slate-100 dark:divide-slate-800">
              {examHistory.map((item, idx) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                >
                  <div className="min-w-0 text-slate-600 dark:text-slate-300">
                    <span className="font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                      {item.score10.toFixed(1)} điểm
                    </span>
                    <span className="mx-2 text-slate-300 dark:text-slate-600">·</span>
                    <span className="tabular-nums">
                      {item.correctCount}/{item.gradedQuestions} câu ({item.percentage}%)
                    </span>
                    <span className="mx-2 text-slate-300 dark:text-slate-600">·</span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {formatDateTime(item.completedAt)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.wrongQuestionIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          onReviewWrongQuestions(
                            item.wrongQuestionIds,
                            `Câu sai bài thi ngày ${formatDateTime(item.completedAt)}`
                          )
                        }
                        className="text-xs font-medium text-sky-700 hover:underline dark:text-sky-400 whitespace-nowrap shrink-0"
                      >
                        Ôn {item.wrongQuestionIds.length} câu sai
                      </button>
                    )}

                    {onDeleteExamResult && (
                      <button
                        type="button"
                        onClick={() => handleDeleteSingleHistory(item, idx)}
                        aria-label={`Xóa lần thi ${formatDateTime(item.completedAt)}`}
                        title="Xóa lần thi này"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-slate-400 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 dark:text-slate-500 dark:hover:border-rose-800 dark:hover:bg-rose-950/50 dark:hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <ConfirmModal
          open={confirmClearHistoryOpen}
          title="Xóa toàn bộ lịch sử thi?"
          description="Bạn có chắc muốn xóa toàn bộ lịch sử thi gần đây không? Hành động này không thể hoàn tác."
          confirmLabel="Xác nhận xóa"
          cancelLabel="Hủy"
          destructive={true}
          onConfirm={handleConfirmClearHistory}
          onCancel={() => setConfirmClearHistoryOpen(false)}
        />
      </div>
    );
  }

  // RUNNING SCREEN
  if (phase === 'running' && activeQuestion) {
    const isFlagged = flaggedIds.includes(activeQuestion.id);

    return (
      <div className="space-y-4">
        {/* Low time alert */}
        {isLowTime && (
          <div className="flex items-center gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm font-medium text-amber-950 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              Còn dưới 5 phút! Hãy kiểm tra lại các câu chưa trả lời hoặc đã đánh dấu xem lại.
            </span>
          </div>
        )}

        {/* Exam top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-4 text-sm">
            <span
              className={`inline-flex items-center gap-1.5 font-mono text-base font-semibold tabular-nums ${
                isLowTime
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              <Clock className="h-4 w-4" />
              {formatTimer(remainingSeconds)}
            </span>
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
              |
            </span>
            <span className="text-slate-600 tabular-nums dark:text-slate-300">
              Đã làm: <strong className="text-slate-900 dark:text-slate-100">{answeredCount}/{examQuestions.length}</strong>
            </span>
            {flaggedIds.length > 0 && (
              <span className="hidden sm:inline text-xs font-medium text-amber-700 tabular-nums dark:text-amber-400">
                ({flaggedIds.length} đánh dấu xem lại)
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setConfirmSubmitOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-sky-700 px-4 text-xs font-semibold text-white transition-colors hover:bg-sky-800 dark:bg-sky-600 dark:hover:bg-sky-500 whitespace-nowrap shrink-0"
          >
            <Send className="h-3.5 w-3.5" />
            <span>Nộp bài</span>
          </button>
        </div>

        {/* Main 2-zone exam layout */}
        <div className="grid gap-6 lg:grid-cols-[1fr_270px] lg:items-start">
          <div className="space-y-4">
            <QuestionCard
              question={activeQuestion}
              displayOptions={activeDisplayOptions}
              selectedOriginalIndex={answers[activeQuestion.id] ?? null}
              onSelectOption={(origIdx) =>
                setAnswers((prev) => ({
                  ...prev,
                  [activeQuestion.id]: origIdx,
                }))
              }
              mode="exam"
              isBookmarked={false}
              onToggleBookmark={() => {}}
              isFlaggedForReview={isFlagged}
              onToggleFlagForReview={() =>
                setFlaggedIds((prev) =>
                  prev.includes(activeQuestion.id)
                    ? prev.filter((id) => id !== activeQuestion.id)
                    : [...prev, activeQuestion.id]
                )
              }
              sequenceNumber={currentIndex + 1}
              totalInSet={examQuestions.length}
            />

            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Câu trước</span>
              </button>

              {currentIndex < examQuestions.length - 1 ? (
                <button
                  type="button"
                  onClick={() =>
                    setCurrentIndex((i) =>
                      Math.min(examQuestions.length - 1, i + 1)
                    )
                  }
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800 dark:bg-sky-600 dark:hover:bg-sky-500 whitespace-nowrap shrink-0"
                >
                  <span>Câu tiếp</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmSubmitOpen(true)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-sky-700 px-4 text-sm font-semibold text-white hover:bg-sky-800 dark:bg-sky-600 dark:hover:bg-sky-500 whitespace-nowrap shrink-0"
                >
                  <Send className="h-4 w-4" />
                  <span>Hoàn tất & Nộp bài</span>
                </button>
              )}
            </div>
          </div>

          {/* Question Palette 1-40 */}
          <aside className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 lg:sticky lg:top-20">
            <h3 className="mb-3 text-xs font-semibold text-slate-900 dark:text-slate-100">
              Bảng câu hỏi (1–{examQuestions.length})
            </h3>
            <div className="grid max-h-[360px] grid-cols-8 gap-1.5 overflow-y-auto no-scrollbar lg:grid-cols-5">
              {examQuestions.map((q, idx) => {
                const done = answers[q.id] !== null && answers[q.id] !== undefined;
                const flag = flaggedIds.includes(q.id);
                const active = idx === currentIndex;

                let cls =
                  'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700';
                if (flag) {
                  cls =
                    'border-amber-400 bg-amber-50 text-amber-900 dark:border-amber-600 dark:bg-amber-950/60 dark:text-amber-300';
                } else if (done) {
                  cls =
                    'border-sky-600 bg-sky-600 text-white dark:border-sky-500 dark:bg-sky-500 dark:text-slate-950';
                }

                if (active) {
                  cls +=
                    ' ring-2 ring-slate-900 ring-offset-1 dark:ring-sky-300 dark:ring-offset-slate-900';
                }

                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    className={`relative flex h-9 items-center justify-center rounded-md border font-mono text-xs font-semibold tabular-nums transition-colors ${cls}`}
                  >
                    {idx + 1}
                    {flag && (
                      <Flag className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 text-amber-600 dark:text-amber-400" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-sm bg-sky-600" />
                <span>Đã làm ({answeredCount})</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-sm border border-slate-300 bg-slate-50 dark:border-slate-600 dark:bg-slate-800" />
                <span>Chưa làm ({examQuestions.length - answeredCount})</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-sm border border-amber-400 bg-amber-50 dark:bg-amber-950" />
                <span>Đánh dấu xem lại ({flaggedIds.length})</span>
              </div>
            </div>
          </aside>
        </div>

        <ConfirmModal
          open={confirmSubmitOpen}
          title="Nộp bài thi thử?"
          description={
            answeredCount < examQuestions.length
              ? `Bạn còn ${examQuestions.length - answeredCount} câu chưa chọn đáp án. Bạn có chắc chắn muốn nộp bài ngay bây giờ không?`
              : `Bạn đã hoàn thành toàn bộ ${examQuestions.length} câu. Xác nhận nộp bài để xem điểm và lời giải chi tiết?`
          }
          confirmLabel="Nộp bài ngay"
          cancelLabel="Làm tiếp"
          onConfirm={finalizeExam}
          onCancel={() => setConfirmSubmitOpen(false)}
        />
      </div>
    );
  }

  // RESULT SCREEN
  if (phase === 'result' && lastResult) {
    const passed = lastResult.percentage >= 50;

    return (
      <div className="space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold">
                {passed ? (
                  <>
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-emerald-700 dark:text-emerald-300">
                      Hoàn thành bài thi thử
                    </span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-5 w-5 text-rose-600 dark:text-rose-400" />
                    <span className="text-rose-700 dark:text-rose-300">
                      Cần ôn tập thêm
                    </span>
                  </>
                )}
              </div>
              <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-slate-100">
                {lastResult.score10.toFixed(1)} / 10 điểm
              </h2>
              <p className="mt-2 text-sm text-slate-600 tabular-nums dark:text-slate-300">
                Đúng {lastResult.correctCount}/{lastResult.gradedQuestions} câu ({lastResult.percentage}%)
                <span className="mx-2 text-slate-300 dark:text-slate-600">·</span>
                Thời gian làm: {formatTimer(lastResult.durationSeconds)} / {lastResult.timeLimitMinutes}:00
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {lastResult.wrongQuestionIds.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onReviewWrongQuestions(
                      lastResult.wrongQuestionIds,
                      `Ôn lại ${lastResult.wrongQuestionIds.length} câu sai của bài thi (${lastResult.score10.toFixed(1)} điểm)`
                    )
                  }
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-rose-600 px-4 text-sm font-medium text-white hover:bg-rose-700 whitespace-nowrap shrink-0"
                >
                  <span>
                    Ôn lại {lastResult.wrongQuestionIds.length} câu sai
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowFullReview((v) => !v)}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
              >
                <span>
                  {showFullReview ? 'Ẩn bài làm' : 'Xem lại toàn bộ bài làm'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setPhase('setup')}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-sky-700 px-4 text-sm font-medium text-white hover:bg-sky-800 dark:bg-sky-600 dark:hover:bg-sky-500 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Thi đề mới</span>
              </button>
            </div>
          </div>

          {/* Chapter breakdown */}
          <div className="mt-7 border-t border-slate-100 pt-6 dark:border-slate-800">
            <h3 className="mb-4 text-sm font-semibold text-slate-900 dark:text-slate-100">
              Thống kê đúng/sai theo từng chương
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {lastResult.chapterBreakdown.map((row) => {
                const ch = CHAPTERS.find((c) => c.id === row.chapter);
                const pct = Math.round((row.correct / row.total) * 100);
                return (
                  <div
                    key={row.chapter}
                    className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-slate-800 truncate dark:text-slate-200">
                        Chương {row.chapter}: {ch?.shortTitle}
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-slate-700 shrink-0 dark:text-slate-200">
                        {row.correct}/{row.total} ({pct}%)
                      </span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <div
                        className={`h-full rounded-full transition-all ${
                          pct >= 75
                            ? 'bg-emerald-500'
                            : pct >= 50
                            ? 'bg-amber-500'
                            : 'bg-rose-500'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Full exam review list — 2-column layout with sticky right-side Danh sách câu */}
        {showFullReview && (
          <div className="space-y-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Chi tiết toàn bộ bài làm ({lastResult.totalQuestions} câu)
            </h3>

            <div className="grid gap-6 lg:grid-cols-[1fr_260px] lg:items-start">
              {/* Left column: detailed review cards */}
              <div className="min-w-0 space-y-4">
                {lastResult.questionIds.map((qid, idx) => {
                  const q = QUESTIONS_BY_ID[qid];
                  if (!q) return null;
                  const opts = getDisplayOptions(q, shuffleOptions, examSeed);
                  const isHighlighted = highlightReviewIndex === idx;
                  const isBookmarked = bookmarks.includes(qid);
                  return (
                    <div
                      key={qid}
                      id={`exam-review-q-${idx}`}
                      data-review-idx={idx}
                      className={`scroll-mt-4 rounded-xl transition-shadow duration-300 ${
                        isHighlighted
                          ? 'ring-2 ring-sky-500/80 ring-offset-2 ring-offset-slate-50 dark:ring-sky-400 dark:ring-offset-slate-950'
                          : ''
                      }`}
                    >
                      <QuestionCard
                        question={q}
                        displayOptions={opts}
                        selectedOriginalIndex={lastResult.answers[qid] ?? null}
                        mode="review"
                        isBookmarked={isBookmarked}
                        onToggleBookmark={() => onToggleBookmark?.(qid)}
                        sequenceNumber={idx + 1}
                        totalInSet={lastResult.totalQuestions}
                      />
                    </div>
                  );
                })}
              </div>

              {/* Right column: sticky Danh sách câu (40) palette on desktop */}
              <aside className="hidden lg:block rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto no-scrollbar">
                <div className="mb-3 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    Danh sách câu ({lastResult.totalQuestions})
                  </span>
                  <span className="font-mono text-slate-500 tabular-nums dark:text-slate-400">
                    {activeReviewIndex + 1}/{lastResult.totalQuestions}
                  </span>
                </div>

                <div className="grid max-h-[360px] grid-cols-5 gap-1.5 overflow-y-auto no-scrollbar pr-0.5">
                  {lastResult.questionIds.map((qid, idx) => {
                    const q = QUESTIONS_BY_ID[qid];
                    if (!q) return null;
                    const chosen = lastResult.answers[qid];
                    const isActive = idx === activeReviewIndex;
                    const isBookmarked = bookmarks.includes(qid);
                    const { cls: baseCls, statusText } = getExamReviewTileMeta(
                      q,
                      chosen
                    );
                    const cls = isActive
                      ? `${baseCls} ring-2 ring-sky-600 ring-offset-1 dark:ring-sky-400 dark:ring-offset-slate-900`
                      : baseCls;

                    return (
                      <button
                        key={qid}
                        type="button"
                        onClick={() => handleJumpToReviewQuestion(idx)}
                        title={`Câu ${idx + 1} (Câu gốc ${q.id}${
                          q.originalId ? ` · ${q.originalId}` : ''
                        }) — ${statusText}${isBookmarked ? ' · Đã lưu' : ''}`}
                        className={`relative flex h-9 items-center justify-center rounded-md border font-mono text-xs font-medium tabular-nums transition-colors ${cls}`}
                      >
                        {idx + 1}
                        {isBookmarked && (
                          <span
                            className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-amber-500"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500/80" />
                    <span>Đúng</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-sm bg-rose-500/80" />
                    <span>Sai</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-sm border border-slate-300 bg-slate-100 dark:border-slate-600 dark:bg-slate-800" />
                    <span>Chưa làm</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-amber-500" />
                    <span>Đã lưu</span>
                  </div>
                </div>
              </aside>
            </div>

            {/* Mobile quick-jump floating button + bottom sheet */}
            <button
              type="button"
              onClick={() => setMobileReviewPaletteOpen(true)}
              className="fixed bottom-4 right-4 z-30 inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white/95 px-3.5 text-xs font-semibold text-slate-900 shadow-md backdrop-blur-sm transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/95 dark:text-slate-100 lg:hidden no-print tabular-nums"
            >
              <List className="h-4 w-4 text-sky-700 dark:text-sky-400" />
              <span>
                Danh sách câu ({activeReviewIndex + 1}/{lastResult.totalQuestions})
              </span>
            </button>

            {mobileReviewPaletteOpen && (
              <div
                className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-[1px] lg:hidden no-print"
                role="dialog"
                aria-modal="true"
                aria-label="Danh sách câu bài thi"
                onClick={() => setMobileReviewPaletteOpen(false)}
              >
                <div
                  className="w-full max-w-lg rounded-t-2xl border-t border-slate-200 bg-white p-4 shadow-xl dark:border-slate-800 dark:bg-slate-900"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      Danh sách câu ({activeReviewIndex + 1}/{lastResult.totalQuestions})
                    </span>
                    <button
                      type="button"
                      onClick={() => setMobileReviewPaletteOpen(false)}
                      aria-label="Đóng danh sách câu"
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid max-h-[50vh] grid-cols-6 gap-1.5 overflow-y-auto no-scrollbar pr-0.5 sm:grid-cols-8">
                    {lastResult.questionIds.map((qid, idx) => {
                      const q = QUESTIONS_BY_ID[qid];
                      if (!q) return null;
                      const chosen = lastResult.answers[qid];
                      const isActive = idx === activeReviewIndex;
                      const isBookmarked = bookmarks.includes(qid);
                      const { cls: baseCls, statusText } = getExamReviewTileMeta(
                        q,
                        chosen
                      );
                      const cls = isActive
                        ? `${baseCls} ring-2 ring-sky-600 ring-offset-1 dark:ring-sky-400 dark:ring-offset-slate-900`
                        : baseCls;

                      return (
                        <button
                          key={qid}
                          type="button"
                          onClick={() => handleJumpToReviewQuestion(idx)}
                          title={`Câu ${idx + 1} (Câu gốc ${q.id}${
                            q.originalId ? ` · ${q.originalId}` : ''
                          }) — ${statusText}${isBookmarked ? ' · Đã lưu' : ''}`}
                          className={`relative flex h-10 items-center justify-center rounded-md border font-mono text-xs font-medium tabular-nums ${cls}`}
                        >
                          {idx + 1}
                          {isBookmarked && (
                            <span
                              className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-amber-500"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  return null;
};
