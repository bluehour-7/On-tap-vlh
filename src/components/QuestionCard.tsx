import React from 'react';
import {
  AlertTriangle,
  Bookmark,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Flag,
  Info,
  XCircle,
} from 'lucide-react';
import { CHAPTERS_BY_ID } from '../data/questions';
import { Question } from '../types';
import { DisplayOption } from '../utils/quiz';
import { AiExplainPanel } from './AiExplainPanel';

interface QuestionCardProps {
  question: Question;
  displayOptions: DisplayOption[];
  selectedOriginalIndex: number | null;
  onSelectOption?: (originalIndex: number) => void;
  mode: 'practice' | 'exam' | 'review' | 'sheet';
  showExplanation?: boolean;
  onToggleExplanation?: () => void;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  isFlaggedForReview?: boolean;
  onToggleFlagForReview?: () => void;
  isInWrongQueue?: boolean;
  wrongStreak?: number;
  onMarkMastered?: () => void;
  sequenceNumber?: number;
  totalInSet?: number;
  aiAvailable?: boolean;
  aiEnabled?: boolean;
  hideAnswerInSheet?: boolean;
  onRevealSheetAnswer?: () => void;
}

export const QuestionCard: React.FC<QuestionCardProps> = ({
  question,
  displayOptions,
  selectedOriginalIndex,
  onSelectOption,
  mode,
  showExplanation = false,
  onToggleExplanation,
  isBookmarked,
  onToggleBookmark,
  isFlaggedForReview = false,
  onToggleFlagForReview,
  isInWrongQueue = false,
  wrongStreak = 0,
  onMarkMastered,
  sequenceNumber,
  totalInSet,
  aiAvailable = false,
  aiEnabled = true,
  hideAnswerInSheet = false,
  onRevealSheetAnswer,
}) => {
  const chapter = CHAPTERS_BY_ID[question.chapter];
  const hasAnswered = selectedOriginalIndex !== null;
  const isGradable = question.correctIndex !== null;
  const isCorrect =
    hasAnswered && isGradable && selectedOriginalIndex === question.correctIndex;

  const isRevealMode =
    mode === 'review' || (mode === 'sheet' && !hideAnswerInSheet);
  const canClickOption =
    (mode === 'practice' && !hasAnswered && isGradable) || mode === 'exam';
  const shouldShowOutcome =
    (mode === 'practice' && hasAnswered) || mode === 'review' || (mode === 'sheet' && !hideAnswerInSheet);

  const shouldRenderExplanation =
    (mode === 'practice' && (hasAnswered || showExplanation)) ||
    mode === 'review' ||
    (mode === 'sheet' && !hideAnswerInSheet) ||
    (mode === 'practice' && !isGradable);

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
      {/* Metadata row — clean unboxed typography */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
          {sequenceNumber !== undefined && totalInSet !== undefined && (
            <>
              <span className="font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                {sequenceNumber}/{totalInSet}
              </span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <span className="font-semibold text-sky-700 dark:text-sky-400">
            Câu {question.id}
          </span>
          <span className="font-mono text-slate-500 dark:text-slate-400">
            ({question.originalId} gốc)
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Chương {question.chapter}: {chapter?.shortTitle}
          </span>
          {isInWrongQueue && mode !== 'exam' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-rose-700 dark:text-rose-400 tabular-nums">
                Cần ôn lại ({Math.min(wrongStreak, 2)}/2 lần đúng liên tiếp)
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {mode === 'exam' && onToggleFlagForReview && (
            <button
              type="button"
              onClick={onToggleFlagForReview}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                isFlaggedForReview
                  ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
              title="Đánh dấu xem lại trong bài thi"
            >
              <Flag className="h-3.5 w-3.5" />
              <span>{isFlaggedForReview ? 'Đã đánh dấu' : 'Xem lại'}</span>
            </button>
          )}

          {mode === 'practice' && onToggleExplanation && (
            <button
              type="button"
              onClick={onToggleExplanation}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
              title="Phím tắt: S"
            >
              {showExplanation || hasAnswered ? (
                <EyeOff className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
              <span>{showExplanation ? 'Ẩn gợi ý' : 'Xem giải thích'}</span>
            </button>
          )}

          {mode !== 'exam' && (
            <button
              type="button"
              onClick={onToggleBookmark}
              aria-label={isBookmarked ? 'Bỏ đánh dấu câu hỏi' : 'Đánh dấu câu hỏi'}
              title="Phím tắt: B"
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                isBookmarked
                  ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              <Bookmark
                className="h-3.5 w-3.5"
                fill={isBookmarked ? 'currentColor' : 'none'}
              />
              <span className="hidden sm:inline">
                {isBookmarked ? 'Đã lưu' : 'Lưu'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Warning banner for missing original image */}
      {question.missingImage && (
        <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-300/90 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-950 dark:border-amber-800 dark:bg-amber-950/45 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            <span className="font-semibold">Thiếu hình gốc</span>
            <span className="mx-1.5" aria-hidden="true">
              —
            </span>
            <span>
              {question.answerDependsOnImage
                ? 'Đáp án phụ thuộc trực tiếp vào hình minh họa trên màn hình LMS. Xem gợi ý nhận biết bên dưới thay vì chấm đúng/sai.'
                : question.note ??
                  'Câu hỏi gốc trên LMS có kèm hình minh họa bị thiếu trong PDF, nhưng vẫn giữ nguyên đáp án kiểm chứng.'}
            </span>
          </div>
        </div>
      )}

      {/* Non-image transparent note (Q12, Q50, Q78) */}
      {!question.missingImage && question.note && (
        <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs leading-relaxed text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
          <span>{question.note}</span>
        </div>
      )}

      {/* Question Prompt */}
      <h2 className="mt-4 text-base sm:text-lg font-semibold leading-relaxed text-slate-900 dark:text-slate-100">
        {question.prompt}
      </h2>

      {/* Options list */}
      <div className="mt-5 grid gap-2.5">
        {displayOptions.map((opt) => {
          const isSelected = selectedOriginalIndex === opt.originalIndex;
          const isTrueOption =
            isGradable && opt.originalIndex === question.correctIndex;

          let containerClass =
            'border-slate-200 bg-white text-slate-800 hover:border-sky-400 hover:bg-sky-50/40 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-100 dark:hover:border-sky-500 dark:hover:bg-sky-950/30';
          let badgeClass =
            'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-600 dark:bg-slate-700/70 dark:text-slate-200';
          let statusLabel: React.ReactNode = null;

          if (mode === 'exam') {
            if (isSelected) {
              containerClass =
                'border-sky-600 bg-sky-50 text-sky-950 dark:border-sky-500 dark:bg-sky-950/50 dark:text-sky-100';
              badgeClass =
                'border-sky-600 bg-sky-600 text-white dark:border-sky-500 dark:bg-sky-500 dark:text-slate-950';
            }
          } else if (shouldShowOutcome && isGradable) {
            if (isTrueOption) {
              containerClass =
                'border-emerald-500 bg-emerald-50/90 text-emerald-950 dark:border-emerald-500/80 dark:bg-emerald-950/45 dark:text-emerald-100';
              badgeClass =
                'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500 dark:text-slate-950';
              statusLabel = (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300 shrink-0">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Đúng</span>
                </span>
              );
            } else if (isSelected && !isTrueOption) {
              containerClass =
                'border-rose-500 bg-rose-50/90 text-rose-950 dark:border-rose-500/80 dark:bg-rose-950/45 dark:text-rose-100';
              badgeClass =
                'border-rose-600 bg-rose-600 text-white dark:border-rose-500 dark:bg-rose-500 dark:text-white';
              statusLabel = (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 dark:text-rose-300 shrink-0">
                  <XCircle className="h-4 w-4" />
                  <span>Bạn chọn</span>
                </span>
              );
            } else {
              containerClass =
                'border-slate-200/80 bg-slate-50/60 text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400';
              badgeClass =
                'border-slate-200 bg-slate-100 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400';
            }
          }

          return (
            <button
              key={opt.originalIndex}
              type="button"
              disabled={!canClickOption}
              onClick={() => onSelectOption?.(opt.originalIndex)}
              className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-lg border px-3.5 py-3 text-left text-sm leading-snug transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${
                canClickOption ? 'cursor-pointer' : 'cursor-default'
              } ${containerClass}`}
            >
              <span className="flex items-start gap-3">
                <span
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-semibold ${badgeClass}`}
                >
                  {opt.label}
                </span>
                <span className="pt-0.5">{opt.text}</span>
              </span>
              {statusLabel}
            </button>
          );
        })}
      </div>

      {/* Sheet mode reveal button */}
      {mode === 'sheet' && hideAnswerInSheet && onRevealSheetAnswer && (
        <div className="mt-4">
          <button
            type="button"
            onClick={onRevealSheetAnswer}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Hiện đáp án & giải thích câu này</span>
          </button>
        </div>
      )}

      {/* Feedback & Explanation block */}
      {shouldRenderExplanation && (
        <div
          className={`mt-5 rounded-lg border p-4 ${
            mode === 'practice' && hasAnswered && isGradable
              ? isCorrect
                ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-800/70 dark:bg-emerald-950/30'
                : 'border-rose-200 bg-rose-50/70 dark:border-rose-800/70 dark:bg-rose-950/30'
              : 'border-slate-200 bg-slate-50 dark:border-slate-700/80 dark:bg-slate-800/60'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold">
              {!isGradable ? (
                <>
                  <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  <span className="text-amber-900 dark:text-amber-200">
                    Đáp án: {question.answerLabelOverride}
                  </span>
                </>
              ) : mode === 'practice' && hasAnswered ? (
                isCorrect ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-emerald-800 dark:text-emerald-300">
                      Chính xác!
                    </span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                    <span className="text-rose-800 dark:text-rose-300">
                      Chưa đúng — Đáp án đúng là{' '}
                      {displayOptions.find(
                        (o) => o.originalIndex === question.correctIndex
                      )?.label ?? ''}
                    </span>
                  </>
                )
              ) : isRevealMode || showExplanation ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-slate-900 dark:text-slate-100">
                    Đáp án đúng:{' '}
                    <span className="text-emerald-700 dark:text-emerald-300">
                      {displayOptions.find(
                        (o) => o.originalIndex === question.correctIndex
                      )?.label ?? ''}
                      . {question.options[question.correctIndex!]}
                    </span>
                  </span>
                </>
              ) : null}
            </div>

            {onMarkMastered && (isInWrongQueue || !isGradable) && (
              <button
                type="button"
                onClick={onMarkMastered}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-50 dark:border-emerald-700 dark:bg-slate-900 dark:text-emerald-300 dark:hover:bg-emerald-950/60 whitespace-nowrap shrink-0"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Đã nắm</span>
              </button>
            )}
          </div>

          <p className="mt-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {!isGradable ? 'Gợi ý nhận biết: ' : 'Giải thích: '}
            </span>
            {question.explanation}
          </p>

          {question.memoryTip && (
            <p className="mt-2 text-xs font-medium text-sky-800 dark:text-sky-300">
              Mẹo nhớ nhanh: {question.memoryTip}
            </p>
          )}

          {mode === 'practice' && (hasAnswered || showExplanation || !isGradable) && (
            <AiExplainPanel
              key={question.id}
              question={question}
              userChoiceIndex={selectedOriginalIndex}
              aiAvailable={aiAvailable}
              aiEnabled={aiEnabled}
            />
          )}
        </div>
      )}
    </article>
  );
};
