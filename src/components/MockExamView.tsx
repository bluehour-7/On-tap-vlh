import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Play,
  RotateCcw,
  Send,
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
}

type ExamPhase = 'setup' | 'running' | 'result';

export const MockExamView: React.FC<MockExamViewProps> = ({
  shuffleOptions,
  onSaveExamResult,
  onReviewWrongQuestions,
  examHistory,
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
  const [lastResult, setLastResult] = useState<ExamResult | null>(null);
  const [showFullReview, setShowFullReview] = useState(false);

  const startTimeRef = useRef<number>(0);
  const submittedRef = useRef(false);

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

        {/* Recent attempts preview */}
        {examHistory.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Các lần thi gần đây ({examHistory.length})
            </h3>
            <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {examHistory.slice(0, 5).map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                >
                  <div className="text-slate-600 dark:text-slate-300">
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
                </div>
              ))}
            </div>
          </div>
        )}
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
            <div className="grid grid-cols-8 gap-1.5 lg:grid-cols-5">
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

        {/* Full exam review list */}
        {showFullReview && (
          <div className="space-y-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Chi tiết toàn bộ bài làm ({lastResult.totalQuestions} câu)
            </h3>
            {lastResult.questionIds.map((qid, idx) => {
              const q = QUESTIONS_BY_ID[qid];
              if (!q) return null;
              const opts = getDisplayOptions(q, shuffleOptions, examSeed);
              return (
                <QuestionCard
                  key={qid}
                  question={q}
                  displayOptions={opts}
                  selectedOriginalIndex={lastResult.answers[qid] ?? null}
                  mode="review"
                  isBookmarked={false}
                  onToggleBookmark={() => {}}
                  sequenceNumber={idx + 1}
                  totalInSet={lastResult.totalQuestions}
                />
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return null;
};
