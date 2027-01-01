import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  ClipboardCheck,
  Layers,
  Menu,
  Moon,
  RotateCcw,
  Sun,
  X,
} from 'lucide-react';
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
    resetWrongQuestions,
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
  const [retryWrongTrigger, setRetryWrongTrigger] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  // Close drawer with Escape key
  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const totalAnswered = useMemo(
    () => Object.values(progress.stats).filter((s) => s.attempts > 0).length,
    [progress.stats]
  );

  const navItems: { id: AppMode; label: string; icon: typeof BookOpen }[] = [
    { id: 'practice', label: 'Luyện tập', icon: BookOpen },
    { id: 'exam', label: 'Thi thử', icon: ClipboardCheck },
    { id: 'flashcard', label: 'Flashcard', icon: Layers },
    { id: 'stats', label: 'Thống kê', icon: BarChart3 },
  ];

  const handleSelectMode = (nextMode: AppMode) => {
    setMode(nextMode);
    setMenuOpen(false);
  };

  const handleOpenWrongQueue = () => {
    if (progress.wrongIds.length === 0) return;
    setCustomSessionIds(null);
    setCustomSessionTitle(null);
    setPracticeChapter('all');
    setPracticeFilter('wrong');
    setMode('practice');
    setRetryWrongTrigger((n) => n + 1);
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReviewCustomIds = (ids: number[], title: string) => {
    setCustomSessionIds(ids);
    setCustomSessionTitle(title);
    setPracticeChapter('all');
    setPracticeFilter('all');
    setMode('practice');
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePracticeChapter = (chapterId: number) => {
    setCustomSessionIds(null);
    setCustomSessionTitle(null);
    setPracticeChapter(chapterId);
    setPracticeFilter('all');
    setMode('practice');
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePracticeMissingImages = () => {
    setCustomSessionIds(null);
    setCustomSessionTitle(null);
    setPracticeChapter('all');
    setPracticeFilter('missing-image');
    setMode('practice');
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const completionPct = Math.round((totalAnswered / QUESTIONS.length) * 100);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Compact fixed 3-line hamburger menu button */}
      <button
        type="button"
        onClick={() => setMenuOpen(true)}
        aria-label="Mở menu điều hướng"
        aria-expanded={menuOpen}
        aria-controls="main-nav-drawer"
        className="fixed left-3 top-3 z-40 inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white/95 text-slate-800 shadow-sm backdrop-blur-sm transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-100 dark:hover:bg-slate-800 no-print"
      >
        <Menu className="h-5 w-5" />
      </button>

      {/* Slide-out navigation drawer */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-50 flex no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Menu điều hướng"
        >
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px] transition-opacity"
            onClick={() => setMenuOpen(false)}
          />

          {/* Panel */}
          <aside
            id="main-nav-drawer"
            className="relative z-10 flex h-full w-72 max-w-[82vw] flex-col border-r border-slate-200 bg-white p-4 shadow-xl dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <div>
                <button
                  type="button"
                  onClick={() => {
                    setCustomSessionIds(null);
                    setCustomSessionTitle(null);
                    setMode('practice');
                    setMenuOpen(false);
                  }}
                  className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100"
                >
                  Vật liệu học
                </button>
                <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  {totalAnswered}/{QUESTIONS.length} câu ({completionPct}%)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Đóng menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav aria-label="Chế độ học" className="mt-4 flex-1 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = mode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectMode(item.id)}
                    className={`flex h-11 w-full items-center gap-3 rounded-lg px-3.5 text-sm font-medium transition-colors ${
                      active
                        ? 'bg-sky-50 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}

              <div className="my-4 border-t border-slate-100 dark:border-slate-800" />

              <button
                type="button"
                disabled={progress.wrongIds.length === 0}
                onClick={handleOpenWrongQueue}
                className={`flex h-11 w-full items-center justify-between gap-2 rounded-lg px-3.5 text-sm font-medium transition-colors tabular-nums ${
                  progress.wrongIds.length === 0
                    ? 'cursor-not-allowed text-slate-400 dark:text-slate-500'
                    : 'text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/50'
                }`}
              >
                <span className="inline-flex items-center gap-3">
                  <RotateCcw className="h-4 w-4 shrink-0" />
                  <span>Làm lại câu sai</span>
                </span>
                <span className="font-mono text-xs">{progress.wrongIds.length}</span>
              </button>
            </nav>

            <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={() =>
                  updateSettings({
                    theme: progress.settings.theme === 'dark' ? 'light' : 'dark',
                  })
                }
                className="flex h-10 w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <span className="inline-flex items-center gap-2">
                  {progress.settings.theme === 'dark' ? (
                    <>
                      <Sun className="h-4 w-4 text-amber-400" />
                      <span>Giao diện Sáng</span>
                    </>
                  ) : (
                    <>
                      <Moon className="h-4 w-4 text-slate-600" />
                      <span>Giao diện Tối</span>
                    </>
                  )}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {progress.settings.theme === 'dark' ? 'Đang bật Tối' : 'Đang bật Sáng'}
                </span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 pb-8 pt-16 sm:px-6 lg:pt-8">
        {/* Quiet context & progress bar */}
        <div className="mb-6 flex flex-col gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between dark:border-slate-800 lg:pl-12 no-print">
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
                <span>Hiện nút Copy prompt AI</span>
              </label>
            )}

            {mode !== 'exam' && (
              <button
                type="button"
                disabled={progress.wrongIds.length === 0}
                onClick={handleOpenWrongQueue}
                title={
                  progress.wrongIds.length === 0
                    ? 'Hiện chưa có câu sai nào cần làm lại'
                    : `Mở danh sách ${progress.wrongIds.length} câu sai và làm lại từ đầu`
                }
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  progress.wrongIds.length === 0
                    ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-500'
                    : 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300 dark:hover:bg-rose-900/50'
                }`}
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
            retryWrongTrigger={retryWrongTrigger}
            headerHidden={true}
            onClearCustomSession={() => {
              setCustomSessionIds(null);
              setCustomSessionTitle(null);
            }}
            onRecordAnswer={recordAnswer}
            onMarkMastered={markAsMastered}
            onResetWrongQuestions={resetWrongQuestions}
            onToggleBookmark={toggleBookmark}
            onUpdateSettings={updateSettings}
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
