import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  List,
  RotateCcw,
  Search,
  Shuffle,
  Square,
  X,
} from 'lucide-react';
import { CHAPTERS, QUESTIONS } from '../data/questions';
import { AppSettings, PracticeFilter, ProgressData } from '../types';
import { getDisplayOptions, matchesSearch, shuffleArray } from '../utils/quiz';
import { QuestionCard } from './QuestionCard';

interface PracticeViewProps {
  progress: ProgressData;
  initialChapter: number | 'all';
  initialFilter: PracticeFilter;
  customQuestionIds: number[] | null;
  customSessionTitle: string | null;
  retryWrongTrigger: number;
  headerHidden: boolean;
  onClearCustomSession: () => void;
  onRecordAnswer: (
    questionId: number,
    isCorrect: boolean,
    options?: { autoClearStreak?: number }
  ) => void;
  onMarkMastered: (questionId: number) => void;
  onResetWrongQuestions: (questionIds: number[]) => void;
  onToggleBookmark: (questionId: number) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
}

export const PracticeView: React.FC<PracticeViewProps> = ({
  progress,
  initialChapter,
  initialFilter,
  customQuestionIds,
  customSessionTitle,
  retryWrongTrigger,
  headerHidden,
  onClearCustomSession,
  onRecordAnswer,
  onMarkMastered,
  onResetWrongQuestions,
  onToggleBookmark,
  onUpdateSettings,
}) => {
  const [selectedChapter, setSelectedChapter] = useState<number | 'all'>(
    initialChapter
  );
  const [filter, setFilter] = useState<PracticeFilter>(initialFilter);
  const [searchQuery, setSearchQuery] = useState('');
  const [shuffleSeed, setShuffleSeed] = useState(1);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [sessionAnswers, setSessionAnswers] = useState<Record<number, number>>(
    {}
  );
  const [showExpMap, setShowExpMap] = useState<Record<number, boolean>>({});
  const [revealedSheetIds, setRevealedSheetIds] = useState<Record<number, boolean>>({});
  const [viewLayout, setViewLayout] = useState<'single' | 'sheet'>('single');
  const [wrongRetryIds, setWrongRetryIds] = useState<number[] | null>(null);
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);

  const isRetryingWrong = wrongRetryIds !== null && filter === 'wrong' && !customQuestionIds;

  const startRetryWrongQuestions = (targetIds: number[]) => {
    const uniqueIds = [...new Set(targetIds)];
    if (uniqueIds.length === 0) return;

    // Selectively reset ONLY the targeted wrong questions (never touching correct questions)
    onResetWrongQuestions(uniqueIds);
    setSessionAnswers((prev) => {
      const next = { ...prev };
      for (const id of uniqueIds) delete next[id];
      return next;
    });
    setShowExpMap((prev) => {
      const next = { ...prev };
      for (const id of uniqueIds) delete next[id];
      return next;
    });
    setRevealedSheetIds((prev) => {
      const next = { ...prev };
      for (const id of uniqueIds) delete next[id];
      return next;
    });
    setWrongRetryIds(uniqueIds);
    setFilter('wrong');
    setCurrentIndex(0);
  };

  useEffect(() => {
    setSelectedChapter(initialChapter);
    setFilter(initialFilter);
    setCurrentIndex(0);
    if (initialFilter !== 'wrong' || customQuestionIds) {
      setWrongRetryIds(null);
    }
  }, [initialChapter, initialFilter, customQuestionIds]);

  // Triggered explicitly when user clicks the top "Làm lại câu sai (N)" button
  useEffect(() => {
    if (retryWrongTrigger === 0) return;
    const ids = [...progress.wrongIds];
    if (ids.length === 0) return;
    setSelectedChapter('all');
    setSearchQuery('');
    startRetryWrongQuestions(ids);
  }, [retryWrongTrigger]);

  const missingCount = useMemo(
    () => QUESTIONS.filter((q) => q.missingImage).length,
    []
  );

  const unansweredCount = useMemo(
    () =>
      QUESTIONS.filter((q) => !progress.stats[q.id]?.attempts).length,
    [progress.stats]
  );

  const filteredQuestions = useMemo(() => {
    let list = customQuestionIds
      ? QUESTIONS.filter((q) => customQuestionIds.includes(q.id))
      : [...QUESTIONS];

    if (!customQuestionIds) {
      if (selectedChapter !== 'all') {
        list = list.filter((q) => q.chapter === selectedChapter);
      }

      if (filter === 'wrong') {
        // Keep active retry snapshot stable while user reads feedback after answering correctly
        const sourceIds =
          wrongRetryIds !== null ? wrongRetryIds : progress.wrongIds;
        list = list.filter((q) => sourceIds.includes(q.id));
      } else if (filter === 'bookmarked') {
        list = list.filter((q) => progress.bookmarks.includes(q.id));
      } else if (filter === 'missing-image') {
        list = list.filter((q) => q.missingImage);
      } else if (filter === 'unanswered') {
        list = list.filter((q) => !progress.stats[q.id]?.attempts);
      }
    }

    if (searchQuery.trim()) {
      list = list.filter((q) => matchesSearch(q, searchQuery));
    }

    if (progress.settings.shuffleQuestions) {
      list = shuffleArray(list, shuffleSeed);
    }

    return list;
  }, [
    customQuestionIds,
    selectedChapter,
    filter,
    searchQuery,
    wrongRetryIds,
    progress.wrongIds,
    progress.bookmarks,
    progress.stats,
    progress.settings.shuffleQuestions,
    shuffleSeed,
  ]);

  const safeIndex =
    filteredQuestions.length === 0
      ? 0
      : Math.min(currentIndex, filteredQuestions.length - 1);
  const activeQuestion = filteredQuestions[safeIndex] ?? null;

  const activeDisplayOptions = useMemo(() => {
    if (!activeQuestion) return [];
    return getDisplayOptions(
      activeQuestion,
      progress.settings.shuffleOptions,
      shuffleSeed
    );
  }, [activeQuestion, progress.settings.shuffleOptions, shuffleSeed]);

  const handleSelectOption = (questionId: number, originalIndex: number) => {
    if (sessionAnswers[questionId] !== undefined) return;
    const question = QUESTIONS.find((q) => q.id === questionId);
    if (!question || question.correctIndex === null) return;

    setSessionAnswers((prev) => ({ ...prev, [questionId]: originalIndex }));
    const isCorrect = originalIndex === question.correctIndex;
    onRecordAnswer(
      questionId,
      isCorrect,
      isRetryingWrong ? { autoClearStreak: 1 } : undefined
    );
  };

  const handleShuffleNow = () => {
    setShuffleSeed((s) => s + 1);
    setSessionAnswers({});
    setCurrentIndex(0);
    if (!progress.settings.shuffleQuestions) {
      onUpdateSettings({ shuffleQuestions: true });
    }
  };

  const handleResetSession = () => {
    setSessionAnswers({});
    setShowExpMap({});
    setRevealedSheetIds({});
    setCurrentIndex(0);
  };

  // Keyboard shortcuts for single-question fast drilling
  useEffect(() => {
    if (viewLayout !== 'single' || !activeQuestion) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      const key = e.key.toLowerCase();

      if (key === 'arrowright' || key === 'enter') {
        if (safeIndex < filteredQuestions.length - 1) {
          e.preventDefault();
          setCurrentIndex((i) => Math.min(i + 1, filteredQuestions.length - 1));
        }
        return;
      }
      if (key === 'arrowleft') {
        if (safeIndex > 0) {
          e.preventDefault();
          setCurrentIndex((i) => Math.max(i - 1, 0));
        }
        return;
      }
      if (key === 'b') {
        e.preventDefault();
        onToggleBookmark(activeQuestion.id);
        return;
      }
      if (key === 's') {
        e.preventDefault();
        setShowExpMap((prev) => ({
          ...prev,
          [activeQuestion.id]: !prev[activeQuestion.id],
        }));
        return;
      }

      const idxMap: Record<string, number> = {
        '1': 0,
        '2': 1,
        '3': 2,
        '4': 3,
        a: 0,
        b: 1,
        c: 2,
        d: 3,
      };
      if (
        key in idxMap &&
        sessionAnswers[activeQuestion.id] === undefined &&
        activeQuestion.correctIndex !== null
      ) {
        const chosenDisplay = activeDisplayOptions[idxMap[key]];
        if (chosenDisplay) {
          e.preventDefault();
          handleSelectOption(activeQuestion.id, chosenDisplay.originalIndex);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    viewLayout,
    activeQuestion,
    activeDisplayOptions,
    safeIndex,
    filteredQuestions.length,
    sessionAnswers,
    onToggleBookmark,
  ]);

  const filterButtons: { id: PracticeFilter; label: string; count?: number }[] = [
    { id: 'all', label: 'Tất cả', count: QUESTIONS.length },
    { id: 'wrong', label: 'Câu sai', count: progress.wrongIds.length },
    { id: 'bookmarked', label: 'Đã lưu', count: progress.bookmarks.length },
    { id: 'missing-image', label: 'Thiếu hình gốc', count: missingCount },
    { id: 'unanswered', label: 'Chưa làm', count: unansweredCount },
  ];

  const answeredInSession = Object.keys(sessionAnswers).filter((id) =>
    filteredQuestions.some((q) => q.id === Number(id))
  ).length;
  const correctInSession = Object.entries(sessionAnswers).filter(([id, ans]) => {
    const q = filteredQuestions.find((item) => item.id === Number(id));
    return q && q.correctIndex !== null && q.correctIndex === ans;
  }).length;

  return (
    <div className="space-y-5">
      {/* Custom session banner (e.g. reviewing wrong answers from mock exam) */}
      {customQuestionIds && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-950 dark:border-sky-800/80 dark:bg-sky-950/50 dark:text-sky-100">
          <div>
            <span className="font-semibold">
              {customSessionTitle || 'Phiên ôn tập tùy chọn'}
            </span>
            <span className="mx-2 text-sky-600 dark:text-sky-400" aria-hidden="true">
              ·
            </span>
            <span className="tabular-nums">{customQuestionIds.length} câu</span>
          </div>
          <button
            type="button"
            onClick={onClearCustomSession}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-300 bg-white px-3 py-1.5 text-xs font-medium text-sky-800 hover:bg-sky-100 dark:border-sky-700 dark:bg-slate-900 dark:text-sky-200 dark:hover:bg-sky-900/50 whitespace-nowrap shrink-0"
          >
            <X className="h-3.5 w-3.5" />
            <span>Thoát phiên</span>
          </button>
        </div>
      )}

      {/* Workspace Toolbar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4 dark:border-slate-800 dark:bg-slate-900 no-print">
        {/* Row 1: Search + Chapter + Layout toggles */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentIndex(0);
                }}
                placeholder="Tìm từ khóa (727, BK8, Đuyra, HRB...)"
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-800"
              />
            </div>

            {!customQuestionIds && (
              <select
                value={selectedChapter}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedChapter(val === 'all' ? 'all' : Number(val));
                  setWrongRetryIds(null);
                  setCurrentIndex(0);
                }}
                aria-label="Lọc theo chương"
                className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20 [color-scheme:light] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:[color-scheme:dark] sm:max-w-xs"
              >
                <option
                  value="all"
                  className="bg-white text-slate-900 dark:bg-slate-800 dark:text-slate-100"
                >
                  Tất cả 8 chương (98 câu)
                </option>
                {CHAPTERS.map((ch) => (
                  <option
                    key={ch.id}
                    value={ch.id}
                    className="bg-white text-slate-900 dark:bg-slate-800 dark:text-slate-100"
                  >
                    Chương {ch.id}: {ch.shortTitle} ({ch.count} câu)
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleShuffleNow}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                progress.settings.shuffleQuestions
                  ? 'border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <Shuffle className="h-3.5 w-3.5" />
              <span>Tráo câu</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShuffleSeed((s) => s + 1);
                onUpdateSettings({
                  shuffleOptions: !progress.settings.shuffleOptions,
                });
              }}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                progress.settings.shuffleOptions
                  ? 'border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <span>Tráo A–D</span>
            </button>

            <div className="flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setViewLayout('single')}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  viewLayout === 'single'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                <Square className="h-3.5 w-3.5" />
                <span>Từng câu</span>
              </button>
              <button
                type="button"
                onClick={() => setViewLayout('sheet')}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  viewLayout === 'sheet'
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span>Toàn trang</span>
              </button>
            </div>
          </div>
        </div>

        {/* Row 2: Filter segmented tabs & Sheet toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
          {!customQuestionIds ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {filterButtons.map((btn) => {
                const active = filter === btn.id;
                return (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => {
                      setFilter(btn.id);
                      setWrongRetryIds(null);
                      setCurrentIndex(0);
                    }}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors tabular-nums whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-slate-900 text-white dark:bg-sky-600 dark:text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                    }`}
                  >
                    {btn.label}
                    {btn.count !== undefined ? ` (${btn.count})` : ''}
                  </button>
                );
              })}
            </div>
          ) : (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Hiển thị {filteredQuestions.length} câu phù hợp
            </span>
          )}

          <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            {viewLayout === 'sheet' ? (
              <button
                type="button"
                onClick={() => {
                  const next = !progress.settings.showAllAnswers;
                  onUpdateSettings({ showAllAnswers: next });
                  if (!next) setRevealedSheetIds({});
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
              >
                {progress.settings.showAllAnswers ? (
                  <EyeOff className="h-3.5 w-3.5" />
                ) : (
                  <Eye className="h-3.5 w-3.5" />
                )}
                <span>
                  {progress.settings.showAllAnswers
                    ? 'Ẩn đáp án toàn trang'
                    : 'Hiện đáp án toàn trang'}
                </span>
              </button>
            ) : (
              <>
                <span className="tabular-nums">
                  Phiên này: <strong className="text-slate-900 dark:text-slate-100">{correctInSession}/{answeredInSession}</strong> đúng
                </span>
                {answeredInSession > 0 && (
                  <button
                    type="button"
                    onClick={handleResetSession}
                    className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Làm lại phiên</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Wrong-questions dedicated control panel inside Câu sai filter */}
      {!customQuestionIds && filter === 'wrong' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/70 px-4 py-3 dark:border-rose-900/70 dark:bg-rose-950/35 no-print">
          <div className="space-y-0.5 text-xs sm:text-sm">
            {isRetryingWrong ? (
              <>
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  Đang làm lại {wrongRetryIds?.length ?? 0} câu sai
                </p>
                <p className="text-xs text-slate-600 tabular-nums dark:text-slate-300">
                  Đã xóa kết quả cũ riêng cho các câu này. Trả lời đúng sẽ tự gỡ khỏi danh sách Câu sai (hiện còn{' '}
                  <strong className="text-rose-700 dark:text-rose-300">
                    {progress.wrongIds.length}
                  </strong>{' '}
                  câu sai).
                </p>
              </>
            ) : (
              <>
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  Xem trước danh sách câu sai ({progress.wrongIds.length} câu)
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {filteredQuestions.length > 0
                    ? 'Đang giữ nguyên trạng thái cũ để bạn xem lại. Bấm nút bên cạnh để làm mới và chọn lại từ đầu chỉ cho các câu sai này.'
                    : 'Hiện không có câu sai nào trong phạm vi lọc này.'}
                </p>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isRetryingWrong && (
              <button
                type="button"
                onClick={() => {
                  setWrongRetryIds(null);
                  setCurrentIndex(0);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <span>Kết thúc lượt làm lại</span>
              </button>
            )}

            <button
              type="button"
              disabled={
                (isRetryingWrong
                  ? progress.wrongIds.length
                  : filteredQuestions.length) === 0
              }
              onClick={() => {
                const targetIds = isRetryingWrong
                  ? progress.wrongIds
                  : filteredQuestions.map((q) => q.id);
                startRetryWrongQuestions(targetIds);
              }}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                (isRetryingWrong
                  ? progress.wrongIds.length
                  : filteredQuestions.length) === 0
                  ? 'cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-500'
                  : 'bg-rose-600 text-white hover:bg-rose-700 dark:bg-rose-600 dark:hover:bg-rose-500'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>
                {isRetryingWrong
                  ? `Làm lại các câu còn sai (${progress.wrongIds.length})`
                  : `Làm lại câu sai (${filteredQuestions.length})`}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Empty state */}
      {filteredQuestions.length === 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Không tìm thấy câu hỏi nào phù hợp
          </p>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            {filter === 'wrong'
              ? 'Danh sách câu sai hiện đang trống. Tiếp tục luyện tập để kiểm tra kiến thức!'
              : filter === 'bookmarked'
              ? 'Bạn chưa đánh dấu câu hỏi nào. Bấm nút Lưu hoặc phím B để lưu câu khó.'
              : 'Thử xóa từ khóa tìm kiếm hoặc chọn bộ lọc Tất cả.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setFilter('all');
              setSelectedChapter('all');
              setSearchQuery('');
              setCurrentIndex(0);
            }}
            className="mt-4 rounded-lg bg-sky-700 px-4 py-2 text-sm font-medium text-white hover:bg-sky-800 dark:bg-sky-600 dark:hover:bg-sky-500"
          >
            Xem tất cả 98 câu
          </button>
        </div>
      )}

      {/* Single interactive view */}
      {filteredQuestions.length > 0 && viewLayout === 'single' && activeQuestion && (
        <div className="grid gap-6 lg:grid-cols-[1fr_260px] lg:items-start">
          <div className="space-y-4">
            <QuestionCard
              question={activeQuestion}
              displayOptions={activeDisplayOptions}
              selectedOriginalIndex={sessionAnswers[activeQuestion.id] ?? null}
              onSelectOption={(origIdx) =>
                handleSelectOption(activeQuestion.id, origIdx)
              }
              mode="practice"
              showExplanation={Boolean(showExpMap[activeQuestion.id])}
              onToggleExplanation={() =>
                setShowExpMap((prev) => ({
                  ...prev,
                  [activeQuestion.id]: !prev[activeQuestion.id],
                }))
              }
              isBookmarked={progress.bookmarks.includes(activeQuestion.id)}
              onToggleBookmark={() => onToggleBookmark(activeQuestion.id)}
              isInWrongQueue={progress.wrongIds.includes(activeQuestion.id)}
              wrongStreak={progress.stats[activeQuestion.id]?.correctStreak ?? 0}
              onMarkMastered={() => onMarkMastered(activeQuestion.id)}
              sequenceNumber={safeIndex + 1}
              totalInSet={filteredQuestions.length}
              aiEnabled={progress.settings.aiEnabled}
            />

            {/* Bottom navigation controls */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                disabled={safeIndex === 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Câu trước</span>
              </button>

              <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400">
                Phím tắt: <kbd className="font-mono font-semibold text-slate-700 dark:text-slate-200">1–4</kbd> chọn · <kbd className="font-mono font-semibold text-slate-700 dark:text-slate-200">→</kbd> tiếp · <kbd className="font-mono font-semibold text-slate-700 dark:text-slate-200">S</kbd> giải thích · <kbd className="font-mono font-semibold text-slate-700 dark:text-slate-200">B</kbd> lưu
              </span>

              <button
                type="button"
                disabled={safeIndex >= filteredQuestions.length - 1}
                onClick={() =>
                  setCurrentIndex((i) =>
                    Math.min(filteredQuestions.length - 1, i + 1)
                  )
                }
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-sky-700 px-4 text-sm font-medium text-white transition-colors hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-sky-600 dark:hover:bg-sky-500 whitespace-nowrap shrink-0"
              >
                <span>Câu tiếp</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Side question navigator — shifts top cleanly when header auto-hides */}
          <aside
            className={`hidden lg:block rounded-xl border border-slate-200 bg-white p-4 transition-[top] duration-200 ease-out dark:border-slate-800 dark:bg-slate-900 lg:sticky lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto ${
              headerHidden ? 'lg:top-4' : 'lg:top-20'
            }`}
          >
            <div className="mb-3 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                Danh sách câu ({filteredQuestions.length})
              </span>
              <span className="font-mono text-slate-500 tabular-nums dark:text-slate-400">
                {safeIndex + 1}/{filteredQuestions.length}
              </span>
            </div>

            <div className="grid max-h-[360px] grid-cols-5 gap-1.5 overflow-y-auto pr-1">
              {filteredQuestions.map((q, idx) => {
                const chosen = sessionAnswers[q.id];
                const isActive = idx === safeIndex;
                const isBookmarked = progress.bookmarks.includes(q.id);
                let cls =
                  'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700';

                if (chosen !== undefined && q.correctIndex !== null) {
                  cls =
                    chosen === q.correctIndex
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-700 dark:bg-rose-950/60 dark:text-rose-300';
                } else if (q.missingImage) {
                  cls =
                    'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-300';
                } else if (progress.stats[q.id]?.attempts) {
                  cls = progress.wrongIds.includes(q.id)
                    ? 'border-rose-200 bg-rose-50/70 text-rose-700 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-300'
                    : 'border-sky-200 bg-sky-50/70 text-sky-800 dark:border-sky-800 dark:bg-sky-950/30 dark:text-sky-300';
                }

                if (isActive) {
                  cls += ' ring-2 ring-sky-600 ring-offset-1 dark:ring-sky-400 dark:ring-offset-slate-900';
                }

                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    title={`Câu ${q.id} (${q.originalId})${isBookmarked ? ' · Đã lưu' : ''}`}
                    className={`relative flex h-9 items-center justify-center rounded-md border font-mono text-xs font-medium tabular-nums transition-colors ${cls}`}
                  >
                    {q.id}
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
                <span>Đúng phiên này</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-sm bg-rose-500/80" />
                <span>Sai / cần ôn lại</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" />
                <span>Thiếu hình gốc</span>
              </div>
            </div>
          </aside>

          {/* Compact mobile/tablet quick-jump button + slide-up sheet */}
          <button
            type="button"
            onClick={() => setMobilePaletteOpen(true)}
            className="fixed bottom-4 right-4 z-30 inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white/95 px-3.5 text-xs font-semibold text-slate-900 shadow-md backdrop-blur-sm transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/95 dark:text-slate-100 lg:hidden no-print tabular-nums"
          >
            <List className="h-4 w-4 text-sky-700 dark:text-sky-400" />
            <span>
              Danh sách câu ({safeIndex + 1}/{filteredQuestions.length})
            </span>
          </button>

          {mobilePaletteOpen && (
            <div
              className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-[1px] lg:hidden no-print"
              role="dialog"
              aria-modal="true"
              aria-label="Danh sách câu hỏi"
              onClick={() => setMobilePaletteOpen(false)}
            >
              <div
                className="w-full max-w-lg rounded-t-2xl border-t border-slate-200 bg-white p-4 shadow-xl dark:border-slate-800 dark:bg-slate-900"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    Danh sách câu ({safeIndex + 1}/{filteredQuestions.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setMobilePaletteOpen(false)}
                    aria-label="Đóng danh sách câu"
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid max-h-[50vh] grid-cols-6 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-8">
                  {filteredQuestions.map((q, idx) => {
                    const chosen = sessionAnswers[q.id];
                    const isActive = idx === safeIndex;
                    const isBookmarked = progress.bookmarks.includes(q.id);
                    let cls =
                      'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300';

                    if (chosen !== undefined && q.correctIndex !== null) {
                      cls =
                        chosen === q.correctIndex
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-700 dark:bg-rose-950/60 dark:text-rose-300';
                    } else if (q.missingImage) {
                      cls =
                        'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-300';
                    } else if (progress.stats[q.id]?.attempts) {
                      cls = progress.wrongIds.includes(q.id)
                        ? 'border-rose-200 bg-rose-50/70 text-rose-700 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-300'
                        : 'border-sky-200 bg-sky-50/70 text-sky-800 dark:border-sky-800 dark:bg-sky-950/30 dark:text-sky-300';
                    }

                    if (isActive) {
                      cls += ' ring-2 ring-sky-600 ring-offset-1 dark:ring-sky-400 dark:ring-offset-slate-900';
                    }

                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => {
                          setCurrentIndex(idx);
                          setMobilePaletteOpen(false);
                        }}
                        className={`relative flex h-10 items-center justify-center rounded-md border font-mono text-xs font-medium tabular-nums ${cls}`}
                      >
                        {q.id}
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

      {/* Full-page Study Sheet view */}
      {filteredQuestions.length > 0 && viewLayout === 'sheet' && (
        <div className="space-y-4">
          {filteredQuestions.map((q, idx) => {
            const opts = getDisplayOptions(
              q,
              progress.settings.shuffleOptions,
              shuffleSeed
            );
            const hide =
              !progress.settings.showAllAnswers && !revealedSheetIds[q.id];
            return (
              <QuestionCard
                key={q.id}
                question={q}
                displayOptions={opts}
                selectedOriginalIndex={null}
                mode="sheet"
                hideAnswerInSheet={hide}
                onRevealSheetAnswer={() =>
                  setRevealedSheetIds((prev) => ({ ...prev, [q.id]: true }))
                }
                isBookmarked={progress.bookmarks.includes(q.id)}
                onToggleBookmark={() => onToggleBookmark(q.id)}
                isInWrongQueue={progress.wrongIds.includes(q.id)}
                wrongStreak={progress.stats[q.id]?.correctStreak ?? 0}
                onMarkMastered={() => onMarkMastered(q.id)}
                sequenceNumber={idx + 1}
                totalInSet={filteredQuestions.length}
                aiEnabled={progress.settings.aiEnabled}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};
