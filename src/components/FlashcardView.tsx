import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  RotateCw,
  Shuffle,
} from 'lucide-react';
import { CHAPTERS, CHAPTERS_BY_ID, QUESTIONS } from '../data/questions';
import { ProgressData } from '../types';
import { shuffleArray } from '../utils/quiz';

interface FlashcardViewProps {
  progress: ProgressData;
  onToggleBookmark: (questionId: number) => void;
}

export const FlashcardView: React.FC<FlashcardViewProps> = ({
  progress,
  onToggleBookmark,
}) => {
  const [chapter, setChapter] = useState<number | 'all'>('all');
  const [subset, setSubset] = useState<'all' | 'wrong' | 'bookmarked'>('all');
  const [shuffled, setShuffled] = useState(false);
  const [seed, setSeed] = useState(1);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const deck = useMemo(() => {
    let list = [...QUESTIONS];
    if (chapter !== 'all') {
      list = list.filter((q) => q.chapter === chapter);
    }
    if (subset === 'wrong') {
      list = list.filter((q) => progress.wrongIds.includes(q.id));
    } else if (subset === 'bookmarked') {
      list = list.filter((q) => progress.bookmarks.includes(q.id));
    }
    if (shuffled) {
      list = shuffleArray(list, seed);
    }
    return list;
  }, [chapter, subset, shuffled, seed, progress.wrongIds, progress.bookmarks]);

  const safeIdx = deck.length === 0 ? 0 : Math.min(index, deck.length - 1);
  const card = deck[safeIdx] ?? null;

  useEffect(() => {
    setFlipped(false);
  }, [safeIdx, chapter, subset, seed]);

  useEffect(() => {
    if (!card) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        setFlipped((v) => !v);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setIndex((i) => Math.min(deck.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setIndex((i) => Math.max(0, i - 1));
      } else if (e.key.toLowerCase() === 'b') {
        e.preventDefault();
        onToggleBookmark(card.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [card, deck.length, onToggleBookmark]);

  const isBookmarked = card ? progress.bookmarks.includes(card.id) : false;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={chapter}
            onChange={(e) => {
              const v = e.target.value;
              setChapter(v === 'all' ? 'all' : Number(v));
              setIndex(0);
            }}
            aria-label="Chọn chương flashcard"
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-sky-500 focus:outline-none [color-scheme:light] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:[color-scheme:dark]"
          >
            <option
              value="all"
              className="bg-white text-slate-900 dark:bg-slate-800 dark:text-slate-100"
            >
              Tất cả 8 chương
            </option>
            {CHAPTERS.map((ch) => (
              <option
                key={ch.id}
                value={ch.id}
                className="bg-white text-slate-900 dark:bg-slate-800 dark:text-slate-100"
              >
                Chương {ch.id}: {ch.shortTitle} ({ch.count})
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
            {(
              [
                { id: 'all', label: 'Tất cả' },
                { id: 'wrong', label: `Câu sai (${progress.wrongIds.length})` },
                { id: 'bookmarked', label: `Đã lưu (${progress.bookmarks.length})` },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => {
                  setSubset(btn.id);
                  setIndex(0);
                }}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  subset === btn.id
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setShuffled(true);
            setSeed((s) => s + 1);
            setIndex(0);
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
        >
          <Shuffle className="h-3.5 w-3.5" />
          <span>Tráo thẻ</span>
        </button>
      </div>

      {/* Empty deck */}
      {!card && (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Chưa có thẻ nào trong bộ lọc này
          </p>
          <button
            type="button"
            onClick={() => {
              setSubset('all');
              setChapter('all');
              setIndex(0);
            }}
            className="mt-4 rounded-lg bg-sky-700 px-4 py-2 text-sm font-medium text-white hover:bg-sky-800 dark:bg-sky-600"
          >
            Xem toàn bộ 98 thẻ
          </button>
        </div>
      )}

      {/* Flip card */}
      {card && (
        <>
          <div className="perspective-1200">
            <div
              role="button"
              tabIndex={0}
              onClick={() => setFlipped((v) => !v)}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault();
                  setFlipped((v) => !v);
                }
              }}
              className={`relative min-h-[340px] w-full cursor-pointer transition-transform duration-300 transform-style-3d ${
                flipped ? 'rotate-y-180' : ''
              }`}
              aria-label="Lật thẻ flashcard"
            >
              {/* Front face */}
              <div className="backface-hidden absolute inset-0 flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <div>
                    <span className="font-semibold text-sky-700 dark:text-sky-400">
                      Câu {card.id}
                    </span>{' '}
                    <span className="font-mono">({card.originalId})</span>
                    <span className="mx-2" aria-hidden="true">
                      ·
                    </span>
                    <span>
                      Chương {card.chapter}: {CHAPTERS_BY_ID[card.chapter]?.shortTitle}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleBookmark(card.id);
                    }}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium ${
                      isBookmarked
                        ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                        : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    <Bookmark
                      className="h-3.5 w-3.5"
                      fill={isBookmarked ? 'currentColor' : 'none'}
                    />
                    <span>{isBookmarked ? 'Đã lưu' : 'Lưu'}</span>
                  </button>
                </div>

                <div className="my-6 space-y-3">
                  {card.missingImage && (
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      <span>Thiếu hình gốc trên PDF</span>
                    </div>
                  )}
                  <h2 className="text-xl sm:text-2xl font-semibold leading-snug text-slate-900 dark:text-slate-100">
                    {card.prompt}
                  </h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Nhẩm đáp án rồi nhấn vào thẻ (hoặc phím Space) để xem đáp án & mẹo nhớ.
                  </p>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono tabular-nums">
                    Thẻ {safeIdx + 1} / {deck.length}
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-medium text-sky-700 dark:text-sky-400">
                    <RotateCw className="h-3.5 w-3.5" />
                    <span>Lật xem đáp án</span>
                  </span>
                </div>
              </div>

              {/* Back face */}
              <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between rounded-xl border border-sky-200 bg-sky-50/70 p-6 sm:p-8 dark:border-sky-800 dark:bg-slate-900">
                <div className="flex items-center justify-between gap-2 text-xs text-sky-800 dark:text-sky-300">
                  <span className="font-semibold">
                    Đáp án & Mẹo nhớ · Câu {card.id}
                  </span>
                  <span className="font-mono tabular-nums">
                    Thẻ {safeIdx + 1} / {deck.length}
                  </span>
                </div>

                <div className="my-4 space-y-4 overflow-y-auto">
                  <div>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Đáp án đúng
                    </p>
                    <p className="mt-1 text-lg sm:text-xl font-bold text-emerald-800 dark:text-emerald-300">
                      {card.correctIndex !== null
                        ? `${String.fromCharCode(65 + card.correctIndex)}. ${card.options[card.correctIndex]}`
                        : card.answerLabelOverride}
                    </p>
                  </div>

                  {card.memoryTip && (
                    <div className="rounded-lg border border-sky-200 bg-white p-3.5 dark:border-sky-900 dark:bg-sky-950/50">
                      <p className="text-xs font-semibold text-sky-800 dark:text-sky-300">
                        Từ khóa mẹo nhớ
                      </p>
                      <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                        {card.memoryTip}
                      </p>
                    </div>
                  )}

                  <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    <strong className="text-slate-900 dark:text-slate-100">
                      Giải thích PDF:{' '}
                    </strong>
                    {card.explanation}
                  </p>
                </div>

                <div className="flex items-center justify-end text-xs font-medium text-sky-700 dark:text-sky-400">
                  <span className="inline-flex items-center gap-1.5">
                    <RotateCw className="h-3.5 w-3.5" />
                    <span>Lật về mặt trước</span>
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={safeIdx === 0}
              onClick={() => setIndex((i) => Math.max(0, i - 1))}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Thẻ trước</span>
            </button>

            <button
              type="button"
              onClick={() => setFlipped((v) => !v)}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-sky-300 bg-sky-50 px-5 text-sm font-semibold text-sky-800 hover:bg-sky-100 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-300 dark:hover:bg-sky-900/60 whitespace-nowrap shrink-0"
            >
              <RotateCw className="h-4 w-4" />
              <span>{flipped ? 'Xem câu hỏi' : 'Lật xem đáp án'}</span>
            </button>

            <button
              type="button"
              disabled={safeIdx >= deck.length - 1}
              onClick={() => setIndex((i) => Math.min(deck.length - 1, i + 1))}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-sky-700 px-4 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-40 dark:bg-sky-600 dark:hover:bg-sky-500 whitespace-nowrap shrink-0"
            >
              <span>Thẻ tiếp</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </>
      )}
    </div>
  );
};
