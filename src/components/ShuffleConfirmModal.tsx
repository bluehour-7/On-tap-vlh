import React, { useEffect } from 'react';
import { RotateCcw, Shuffle, X } from 'lucide-react';

export type ShuffleActionType =
  | 'shuffle-questions'
  | 'reset-questions'
  | 'shuffle-options'
  | 'reset-options';

interface ShuffleConfirmModalProps {
  action: ShuffleActionType | null;
  currentAnsweredCount: number;
  onKeepResults: () => void;
  onResetSession: () => void;
  onCancel: () => void;
}

const ACTION_COPY: Record<
  ShuffleActionType,
  {
    title: string;
    description: string;
    keepLabel: string;
    resetLabel: string;
    isReset: boolean;
  }
> = {
  'shuffle-questions': {
    title: 'Tráo thứ tự câu hỏi?',
    description:
      'Bạn muốn giữ nguyên kết quả đã làm theo ID câu hỏi gốc, hay làm mới phiên hiện tại để làm lại từ đầu?',
    keepLabel: 'Tráo & giữ kết quả cũ',
    resetLabel: 'Tráo & làm mới',
    isReset: false,
  },
  'shuffle-options': {
    title: 'Tráo thứ tự đáp án A–D?',
    description:
      'Đáp án đã chọn và đáp án đúng luôn được ánh xạ theo nội dung gốc. Bạn muốn giữ kết quả cũ hay làm mới phiên hiện tại?',
    keepLabel: 'Tráo & giữ kết quả cũ',
    resetLabel: 'Tráo & làm mới',
    isReset: false,
  },
  'reset-questions': {
    title: 'Đưa thứ tự câu hỏi về mặc định?',
    description:
      'Khôi phục thứ tự câu gốc (1–98). Bạn muốn giữ nguyên kết quả cũ theo ID câu hỏi gốc hay làm mới phiên hiện tại?',
    keepLabel: 'Về mặc định & giữ kết quả cũ',
    resetLabel: 'Về mặc định & làm mới',
    isReset: true,
  },
  'reset-options': {
    title: 'Đưa thứ tự đáp án A–D về mặc định?',
    description:
      'Khôi phục thứ tự đáp án A–D gốc của tài liệu. Bạn muốn giữ nguyên kết quả cũ hay làm mới phiên hiện tại?',
    keepLabel: 'Về mặc định & giữ kết quả cũ',
    resetLabel: 'Về mặc định & làm mới',
    isReset: true,
  },
};

export const ShuffleConfirmModal: React.FC<ShuffleConfirmModalProps> = ({
  action,
  currentAnsweredCount,
  onKeepResults,
  onResetSession,
  onCancel,
}) => {
  useEffect(() => {
    if (!action) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [action, onCancel]);

  if (!action) return null;

  const copy = ACTION_COPY[action];
  const Icon = copy.isReset ? RotateCcw : Shuffle;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shuffle-modal-title"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
              <Icon className="h-4 w-4" />
            </span>
            <h3
              id="shuffle-modal-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              {copy.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Đóng hộp thoại"
            className="rounded-lg p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {copy.description}
        </p>

        {currentAnsweredCount > 0 && (
          <p className="mt-2 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            Phiên hiện tại đang có {currentAnsweredCount} câu đã chọn đáp án.
          </p>
        )}

        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={onKeepResults}
            className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-sky-700 px-4 text-sm font-medium text-white transition-colors hover:bg-sky-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:bg-sky-600 dark:hover:bg-sky-500"
          >
            {copy.keepLabel}
          </button>

          <button
            type="button"
            onClick={onResetSession}
            className="inline-flex h-10 w-full items-center justify-center rounded-lg border border-rose-300 bg-rose-50 px-4 text-sm font-medium text-rose-800 transition-colors hover:bg-rose-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200 dark:hover:bg-rose-900/50"
          >
            {copy.resetLabel}
          </button>

          <button
            type="button"
            onClick={onCancel}
            className="inline-flex h-9 w-full items-center justify-center rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Hủy
          </button>
        </div>
      </div>
    </div>
  );
};
