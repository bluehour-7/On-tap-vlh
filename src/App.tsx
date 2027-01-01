import { useEffect, useMemo, useState } from 'react';
import { Moon, RotateCcw, Sun } from 'lucide-react';
import { FlashcardView } from './components/FlashcardView';
import { MockExamView } from './components/MockExamView';
import { PracticeView } from './components/PracticeView';
import { StatsView } from './components/StatsView';
import { QUESTIONS } from './data/questions';
import { useProgress } from './hooks/useProgress';
import { AppMode, PracticeFilter } from './types';

export default function App() {
  const {
    progress,
    recordAnswer,
    markAsMastered,
    toggleBookmark,
    addExamResult,
    updateSettings,
    resetProgress,
    importProgress,
  } = useProgress();

  const [mode, setMode] = useState<AppMode>('practice');
  const [practiceChapter, setPracticeChapter] = useState<number | 'all'>('all');
  const [practiceFilter, setPracticeFilter] = useState<PracticeFilter>('all');
  const [customSessionIds, setCustomSessionIds] = useState<number[] | null>(null);
  const [customSessionTitle, setCustomSessionTitle] = useState<string | null>(null);
  const [aiAvailable, setAiAvailable] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/ai/status')
      .then((res) => (res.ok ? res.json() : { available: false }))
      .then((data: { available?: boolean }) => {
        if (active) setAiAvailable(Boolean(data.available));
      })
      .catch(() => {
        if (active) setAiAvailable(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const totalAnswered = useMemo(
    () => Object.values(progress.stats).filter((s) => s.attempts > 0).length,
    [progress.stats]
  );

  const navItems: { id: AppMode; label: string }[] = [
    { id: 'practice', label: 'Luyện tập' },
    { id: 'exam', label: 'Thi thử' },
    { id: 'flashcard', label: 'Flashcard' },
    { id: 'stats', label: 'Thống kê' },
  ];

  const handleOpenWrongQueue = () => {
    setCustomSessionIds(null);
    setCustomSessionTitle(null);
    setPracticeChapter('all');
    setPracticeFilter('wrong');
    setMode('practice');
  };

  const handleReviewCustomIds = (ids: number[], title: string) => {
    setCustomSessionIds(ids);
    setCustomSessionTitle(title);
    setPracticeChapter('all');
    setPracticeFilter('all');
    setMode('practice');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePracticeChapter = (chapterId: number) => {
    setCustomSessionIds(null);
    setCustomSessionTitle(null);
    setPracticeChapter(chapterId);
    setPracticeFilter('all');
    setMode('practice');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePracticeMissingImages = () => {
    setCustomSessionIds(null);
    setCustomSessionTitle(null);
    setPracticeChapter('all');
    setPracticeFilter('missing-image');
    setMode('practice');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const completionPct = Math.round((totalAnswered / QUESTIONS.length) * 100);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Clean 3-zone Top Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95 no-print">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:gap-8 sm:px-6">
          {/* Zone 1: Single-line brand wordmark */}
          <button
            type="button"
            onClick={() => {
              setCustomSessionIds(null);
              setCustomSessionTitle(null);
              setMode('practice');
            }}
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            Vật liệu học
          </button>

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            aria-label="Chế độ học"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {navItems.map((item) => {
              const active = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className={`relative py-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-sky-700 dark:text-sky-400'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-sky-700 dark:bg-sky-400" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Primary compact utility action (Theme switch) */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() =>
                updateSettings({
                  theme: progress.settings.theme === 'dark' ? 'light' : 'dark',
                })
              }
              aria-label={
                progress.settings.theme === 'dark'
                  ? 'Chuyển sang giao diện sáng'
                  : 'Chuyển sang giao diện tối'
              }
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
            >
              {progress.settings.theme === 'dark' ? (
                <>
                  <Sun className="h-4 w-4 text-amber-400" />
                  <span className="hidden sm:inline">Sáng</span>
                </>
              ) : (
                <>
                  <Moon className="h-4 w-4 text-slate-600" />
                  <span className="hidden sm:inline">Tối</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Mobile compact nav row (single scrollable strip, stays well below 15% viewport height) */}
        <nav
          aria-label="Chế độ học trên điện thoại"
          className="flex md:hidden items-center justify-around border-t border-slate-100 px-2 py-1.5 dark:border-slate-800"
        >
          {navItems.map((item) => {
            const active = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setMode(item.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-sky-50 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {/* Quiet context & progress bar */}
        <div className="mb-6 flex flex-col gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between dark:border-slate-800 no-print">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {mode === 'practice' && 'Luyện tập trắc nghiệm'}
              {mode === 'exam' && 'Phòng thi thử 40 câu'}
              {mode === 'flashcard' && 'Flashcard & Mẹo nhớ nhanh'}
              {mode === 'stats' && 'Thống kê tiến độ & điểm yếu'}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              98 câu hỏi chuẩn hóa theo 8 chương (Fe₃C, α/γ/δ, TCVN/ΓOCT)
              <span className="mx-2" aria-hidden="true">
                ·
              </span>
              <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                Tiến độ: {totalAnswered}/{QUESTIONS.length} ({completionPct}%)
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {mode === 'practice' && (
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={progress.settings.aiEnabled}
                  onChange={(e) =>
                    updateSettings({ aiEnabled: e.target.checked })
                  }
                  className="h-3.5 w-3.5 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                />
                <span>Hiện nút Giải thích AI</span>
              </label>
            )}

            {progress.wrongIds.length > 0 && mode !== 'exam' && (
              <button
                type="button"
                onClick={handleOpenWrongQueue}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300 dark:hover:bg-rose-900/50 whitespace-nowrap shrink-0 tabular-nums"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Làm lại câu sai ({progress.wrongIds.length})</span>
              </button>
            )}
          </div>
        </div>

        {/* Active View */}
        {mode === 'practice' && (
          <PracticeView
            progress={progress}
            initialChapter={practiceChapter}
            initialFilter={practiceFilter}
            customQuestionIds={customSessionIds}
            customSessionTitle={customSessionTitle}
            onClearCustomSession={() => {
              setCustomSessionIds(null);
              setCustomSessionTitle(null);
            }}
            onRecordAnswer={recordAnswer}
            onMarkMastered={markAsMastered}
            onToggleBookmark={toggleBookmark}
            onUpdateSettings={updateSettings}
            aiAvailable={aiAvailable}
          />
        )}

        {mode === 'exam' && (
          <MockExamView
            shuffleOptions={progress.settings.shuffleOptions}
            onSaveExamResult={addExamResult}
            onReviewWrongQuestions={handleReviewCustomIds}
            examHistory={progress.examHistory}
          />
        )}

        {mode === 'flashcard' && (
          <FlashcardView
            progress={progress}
            onToggleBookmark={toggleBookmark}
          />
        )}

        {mode === 'stats' && (
          <StatsView
            progress={progress}
            onPracticeChapter={handlePracticeChapter}
            onPracticeMissingImages={handlePracticeMissingImages}
            onReviewExamWrong={handleReviewCustomIds}
            onResetProgress={resetProgress}
            onImportProgress={importProgress}
          />
        )}
      </main>

      {/* Quiet minimal footer */}
      <footer className="mt-12 border-t border-slate-200 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400 no-print">
        Dữ liệu gồm đủ 98 câu hỏi (8 chương) trích xuất trực tiếp từ file PDF ôn tập Vật liệu học · Tự động lưu tiến độ trên trình duyệt.
      </footer>
    </div>
  );
}
