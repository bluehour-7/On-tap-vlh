import {
  CSSProperties,
  PointerEvent as ReactPointerEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Layers,
  Menu,
  Moon,
  PanelLeftClose,
  Pin,
  PinOff,
  RotateCcw,
  Sun,
  X,
} from 'lucide-react';
import { FlashcardView } from './components/FlashcardView';
import { MockExamView } from './components/MockExamView';
import { PracticeView } from './components/PracticeView';
import { StatsView } from './components/StatsView';
import { CHAPTERS, QUESTIONS } from './data/questions';
import { useProgress } from './hooks/useProgress';
import { AppMode, PracticeFilter } from './types';
import {
  clampSidebarWidth,
  SIDEBAR_DEFAULT_WIDTH,
  SIDEBAR_MAX_WIDTH,
  SIDEBAR_MIN_WIDTH,
} from './utils/storage';

export default function App() {
  const {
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
  } = useProgress();

  const [mode, setMode] = useState<AppMode>('practice');
  const [practiceChapter, setPracticeChapter] = useState<number | 'all'>('all');
  const [practiceFilter, setPracticeFilter] = useState<PracticeFilter>('all');
  const [customSessionIds, setCustomSessionIds] = useState<number[] | null>(null);
  const [customSessionTitle, setCustomSessionTitle] = useState<string | null>(null);
  const [retryWrongTrigger, setRetryWrongTrigger] = useState(0);

  // Desktop vertical sidebar: collapsed icon rail by default, expandable overlay or pinned push
  const sidebarPinned = Boolean(progress.settings.sidebarPinned);
  const [desktopExpanded, setDesktopExpanded] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [tocOpen, setTocOpen] = useState(true);

  const [sidebarWidth, setSidebarWidth] = useState(() =>
    clampSidebarWidth(progress.settings.sidebarWidth)
  );
  const [isResizing, setIsResizing] = useState(false);
  const sidebarWidthRef = useRef(sidebarWidth);
  sidebarWidthRef.current = sidebarWidth;

  // Keep local width synced if progress is imported/reset from StatsView
  useEffect(() => {
    if (isResizing) return;
    setSidebarWidth(clampSidebarWidth(progress.settings.sidebarWidth));
  }, [progress.settings.sidebarWidth, isResizing]);

  const isDesktopOpen = sidebarPinned || desktopExpanded;

  // Pointer drag resizing for desktop expanded sidebar (200px - 400px)
  useEffect(() => {
    if (!isResizing) return;

    const prevCursor = document.body.style.cursor;
    const prevUserSelect = document.body.style.userSelect;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const handlePointerMove = (e: PointerEvent) => {
      const next = clampSidebarWidth(e.clientX);
      sidebarWidthRef.current = next;
      setSidebarWidth(next);
    };

    const handlePointerEnd = () => {
      setIsResizing(false);
      updateSettings({ sidebarWidth: sidebarWidthRef.current });
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerEnd);
    window.addEventListener('pointercancel', handlePointerEnd);

    return () => {
      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevUserSelect;
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerEnd);
      window.removeEventListener('pointercancel', handlePointerEnd);
    };
  }, [isResizing, updateSettings]);

  const handleStartResize = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsResizing(true);
  };

  const handleResetSidebarWidth = () => {
    sidebarWidthRef.current = SIDEBAR_DEFAULT_WIDTH;
    setSidebarWidth(SIDEBAR_DEFAULT_WIDTH);
    updateSettings({ sidebarWidth: SIDEBAR_DEFAULT_WIDTH });
  };

  // Close unpinned overlay drawer with Escape key
  useEffect(() => {
    if (!mobileMenuOpen && !(desktopExpanded && !sidebarPinned)) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        if (!sidebarPinned) setDesktopExpanded(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen, desktopExpanded, sidebarPinned]);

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

  const closeTransientMenus = () => {
    setMobileMenuOpen(false);
    if (!sidebarPinned) {
      setDesktopExpanded(false);
    }
  };

  const handleSelectMode = (nextMode: AppMode) => {
    setMode(nextMode);
    closeTransientMenus();
  };

  const handleTogglePin = () => {
    if (sidebarPinned) {
      // Unpin collapses sidebar back to compact icon rail
      updateSettings({ sidebarPinned: false });
      setDesktopExpanded(false);
    } else {
      updateSettings({ sidebarPinned: true });
      setDesktopExpanded(true);
    }
  };

  const handleCollapseDesktop = () => {
    if (sidebarPinned) {
      updateSettings({ sidebarPinned: false });
    }
    setDesktopExpanded(false);
  };

  const handleOpenWrongQueue = () => {
    if (progress.wrongIds.length === 0) return;
    setCustomSessionIds(null);
    setCustomSessionTitle(null);
    setPracticeChapter('all');
    setPracticeFilter('wrong');
    setMode('practice');
    setRetryWrongTrigger((n) => n + 1);
    closeTransientMenus();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReviewCustomIds = (ids: number[], title: string) => {
    setCustomSessionIds(ids);
    setCustomSessionTitle(title);
    setPracticeChapter('all');
    setPracticeFilter('all');
    setMode('practice');
    closeTransientMenus();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePracticeChapter = (chapterId: number | 'all') => {
    setCustomSessionIds(null);
    setCustomSessionTitle(null);
    setPracticeChapter(chapterId);
    setPracticeFilter('all');
    setMode('practice');
    closeTransientMenus();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePracticeMissingImages = () => {
    setCustomSessionIds(null);
    setCustomSessionTitle(null);
    setPracticeChapter('all');
    setPracticeFilter('missing-image');
    setMode('practice');
    closeTransientMenus();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleTheme = () => {
    updateSettings({
      theme: progress.settings.theme === 'dark' ? 'light' : 'dark',
    });
  };

  const completionPct = Math.round((totalAnswered / QUESTIONS.length) * 100);

  const renderExpandedSidebarContent = (variant: 'desktop' | 'mobile') => (
    <>
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
        <div className="min-w-0">
          <button
            type="button"
            onClick={() => {
              setCustomSessionIds(null);
              setCustomSessionTitle(null);
              setMode('practice');
              closeTransientMenus();
            }}
            className="truncate text-base font-bold tracking-tight text-slate-900 dark:text-slate-100"
          >
            Vật liệu học
          </button>
          <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
            {totalAnswered}/{QUESTIONS.length} câu ({completionPct}%)
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {variant === 'desktop' && (
            <button
              type="button"
              onClick={handleTogglePin}
              aria-pressed={sidebarPinned}
              aria-label={sidebarPinned ? 'Bỏ ghim thanh điều hướng' : 'Ghim thanh điều hướng'}
              title={sidebarPinned ? 'Bỏ ghim & thu gọn' : 'Ghim cố định'}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                sidebarPinned
                  ? 'border-sky-300 bg-sky-50 text-sky-700 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                  : 'border-transparent text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
              }`}
            >
              {sidebarPinned ? (
                <PinOff className="h-4 w-4" />
              ) : (
                <Pin className="h-4 w-4" />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              variant === 'desktop'
                ? handleCollapseDesktop()
                : setMobileMenuOpen(false)
            }
            aria-label="Thu gọn menu"
            title="Thu gọn"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            {variant === 'desktop' ? (
              <PanelLeftClose className="h-4 w-4" />
            ) : (
              <X className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      <div className="mt-3 flex-1 overflow-y-auto no-scrollbar pr-0.5 space-y-4">
        {/* Main tabs */}
        <nav aria-label="Chế độ học" className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectMode(item.id)}
                className={`flex h-9 w-full items-center gap-3 rounded-lg px-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-sky-50 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Quick wrong queue action */}
        <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
          <button
            type="button"
            disabled={progress.wrongIds.length === 0}
            onClick={handleOpenWrongQueue}
            className={`flex h-9 w-full items-center justify-between gap-2 rounded-lg px-2.5 text-sm font-medium transition-colors tabular-nums ${
              progress.wrongIds.length === 0
                ? 'cursor-not-allowed text-slate-400 dark:text-slate-500'
                : 'text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/50'
            }`}
          >
            <span className="inline-flex items-center gap-3 truncate">
              <RotateCcw className="h-4 w-4 shrink-0" />
              <span className="truncate">Làm lại câu sai</span>
            </span>
            <span className="font-mono text-xs">{progress.wrongIds.length}</span>
          </button>
        </div>

        {/* Table of contents: 8 chapters */}
        <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setTocOpen((o) => !o)}
            aria-expanded={tocOpen}
            className="flex w-full items-center justify-between rounded-md px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500 transition-colors hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
          >
            <span>Mục lục 8 chương</span>
            {tocOpen ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" />
            )}
          </button>

          {tocOpen && (
            <div className="mt-1.5 space-y-0.5">
              <button
                type="button"
                onClick={() => handlePracticeChapter('all')}
                className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors ${
                  mode === 'practice' &&
                  !customSessionIds &&
                  practiceFilter === 'all' &&
                  practiceChapter === 'all'
                    ? 'bg-sky-50 font-semibold text-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                }`}
              >
                <span className="truncate">Tất cả chương</span>
                <span className="font-mono text-[11px] tabular-nums opacity-75">
                  {QUESTIONS.length}
                </span>
              </button>
              {CHAPTERS.map((ch) => {
                const activeChapter =
                  mode === 'practice' &&
                  !customSessionIds &&
                  practiceChapter === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => handlePracticeChapter(ch.id)}
                    title={`Chương ${ch.id}: ${ch.title}`}
                    className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors ${
                      activeChapter
                        ? 'bg-sky-50 font-semibold text-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                    }`}
                  >
                    <span className="truncate">
                      C{ch.id}: {ch.shortTitle}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums opacity-75">
                      {ch.count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800">
        <button
          type="button"
          onClick={handleToggleTheme}
          className="flex h-9 w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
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
            {progress.settings.theme === 'dark' ? 'Tối' : 'Sáng'}
          </span>
        </button>
      </div>
    </>
  );

  return (
    <div
      className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100"
      style={{ '--sidebar-w': `${sidebarWidth}px` } as CSSProperties}
    >
      {/* Desktop browser-style vertical sidebar (collapsed icon rail w-14 / resizable expanded panel) */}
      {!sidebarPinned && desktopExpanded && (
        <div
          className="fixed inset-0 z-30 hidden bg-slate-900/20 backdrop-blur-[1px] lg:block no-print"
          aria-hidden="true"
          onClick={() => setDesktopExpanded(false)}
        />
      )}

      <aside
        aria-label="Thanh điều hướng dọc"
        className={`fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:flex no-print ${
          isResizing ? '' : 'transition-[width] duration-200 ease-out'
        } ${
          isDesktopOpen ? 'sidebar-expanded-w p-3' : 'w-14 items-center py-3'
        } ${desktopExpanded && !sidebarPinned ? 'shadow-xl' : ''}`}
      >
        {isDesktopOpen ? (
          <>
            {renderExpandedSidebarContent('desktop')}
            {/* Thin drag-resize handle on right edge (desktop only) */}
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Kéo để chỉnh độ rộng thanh điều hướng"
              aria-valuemin={SIDEBAR_MIN_WIDTH}
              aria-valuemax={SIDEBAR_MAX_WIDTH}
              aria-valuenow={sidebarWidth}
              title="Kéo để đổi độ rộng (nháy đúp để về mặc định)"
              onPointerDown={handleStartResize}
              onDoubleClick={handleResetSidebarWidth}
              className={`absolute inset-y-0 -right-[3px] z-50 w-1.5 touch-none select-none cursor-col-resize transition-colors ${
                isResizing
                  ? 'bg-sky-500/50 dark:bg-sky-400/50'
                  : 'hover:bg-sky-500/35 dark:hover:bg-sky-400/35'
              }`}
            />
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setDesktopExpanded(true)}
              aria-label="Mở rộng thanh điều hướng"
              title="Mở rộng menu (hoặc ghim)"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>

            <nav
              aria-label="Chế độ học"
              className="mt-4 flex flex-1 flex-col items-center gap-1.5"
            >
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = mode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectMode(item.id)}
                    aria-label={item.label}
                    title={item.label}
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-lg transition-colors ${
                      active
                        ? 'bg-sky-50 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                    }`}
                  >
                    <Icon className="h-4.5 w-4.5" />
                  </button>
                );
              })}

              <div className="my-2 w-6 border-t border-slate-200 dark:border-slate-800" />

              <button
                type="button"
                disabled={progress.wrongIds.length === 0}
                onClick={handleOpenWrongQueue}
                aria-label={`Làm lại câu sai (${progress.wrongIds.length})`}
                title={
                  progress.wrongIds.length === 0
                    ? 'Chưa có câu sai'
                    : `Làm lại câu sai (${progress.wrongIds.length})`
                }
                className={`relative inline-flex h-10 w-10 items-center justify-center rounded-lg transition-colors ${
                  progress.wrongIds.length === 0
                    ? 'cursor-not-allowed text-slate-300 dark:text-slate-600'
                    : 'text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50'
                }`}
              >
                <RotateCcw className="h-4 w-4" />
                {progress.wrongIds.length > 0 && (
                  <span
                    className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-rose-500"
                    aria-hidden="true"
                  />
                )}
              </button>
            </nav>

            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={
                progress.settings.theme === 'dark'
                  ? 'Chuyển sang giao diện Sáng'
                  : 'Chuyển sang giao diện Tối'
              }
              title={
                progress.settings.theme === 'dark'
                  ? 'Giao diện Sáng'
                  : 'Giao diện Tối'
              }
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {progress.settings.theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-slate-600" />
              )}
            </button>
          </>
        )}
      </aside>

      {/* Mobile compact floating 3-line menu button */}
      <button
        type="button"
        onClick={() => setMobileMenuOpen(true)}
        aria-label="Mở menu điều hướng"
        aria-expanded={mobileMenuOpen}
        aria-controls="mobile-nav-drawer"
        className="fixed left-3 top-3 z-40 inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white/95 text-slate-800 shadow-sm backdrop-blur-sm transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-100 dark:hover:bg-slate-800 lg:hidden no-print"
      >
        <Menu className="h-5 w-5" />
      </button>

      {/* Mobile slide-out overlay drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Menu điều hướng"
        >
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside
            id="mobile-nav-drawer"
            className="relative z-10 flex h-full w-72 max-w-[84vw] flex-col border-r border-slate-200 bg-white p-3.5 shadow-xl dark:border-slate-800 dark:bg-slate-900"
          >
            {renderExpandedSidebarContent('mobile')}
          </aside>
        </div>
      )}

      {/* Main Content wrapper — pushes smoothly right when desktop sidebar is pinned */}
      <div
        className={`min-w-0 ${
          isResizing ? '' : 'transition-[padding] duration-200 ease-out'
        } ${sidebarPinned ? 'sidebar-pinned-offset' : 'sidebar-rail-offset'}`}
      >
        <main className="mx-auto max-w-6xl px-4 pb-8 pt-16 sm:px-6 lg:pt-8">
          {/* Gentle localStorage quota / save error notice */}
          {storageError && (
            <div
              role="alert"
              className="mb-4 flex items-start justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-950 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200 no-print"
            >
              <span className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>
                  {storageError === 'quota'
                    ? 'Bộ nhớ trình duyệt (localStorage) đã đầy nên không thể lưu thêm dữ liệu mới. Bạn có thể xóa bớt lịch sử thi cũ hoặc xuất JSON sao lưu.'
                    : 'Không thể lưu tiến độ vào trình duyệt lúc này. Hãy kiểm tra quyền lưu trữ của trình duyệt.'}
                </span>
              </span>
              <button
                type="button"
                onClick={dismissStorageError}
                aria-label="Đóng thông báo"
                className="rounded p-0.5 text-amber-800 hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-900/50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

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
              onChapterChange={setPracticeChapter}
            />
          )}

          {mode === 'exam' && (
            <MockExamView
              shuffleOptions={progress.settings.shuffleOptions}
              onSaveExamResult={addExamResult}
              onReviewWrongQuestions={handleReviewCustomIds}
              examHistory={progress.examHistory}
              onDeleteExamResult={deleteExamResult}
              onRestoreExamResult={restoreExamResult}
              onClearExamHistory={clearExamHistory}
              bookmarks={progress.bookmarks}
              onToggleBookmark={toggleBookmark}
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
              onPracticeChapter={(ch) => handlePracticeChapter(ch)}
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
    </div>
  );
}
