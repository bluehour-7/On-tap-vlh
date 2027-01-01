import React, { useState } from 'react';
import { BookOpenCheck, Loader2, RefreshCw, AlertCircle } from 'lucide-react';
import { CHAPTERS_BY_ID } from '../data/questions';
import { Question } from '../types';

interface AiExplainPanelProps {
  question: Question;
  userChoiceIndex: number | null;
  aiAvailable: boolean;
  aiEnabled: boolean;
}

export const AiExplainPanel: React.FC<AiExplainPanelProps> = ({
  question,
  userChoiceIndex,
  aiAvailable,
  aiEnabled,
}) => {
  const [loading, setLoading] = useState(false);
  const [content, setContent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!aiEnabled) return null;

  const handleRequest = async () => {
    setLoading(true);
    setError(null);

    try {
      const correctAnswer =
        question.correctIndex !== null
          ? `${String.fromCharCode(97 + question.correctIndex)}. ${question.options[question.correctIndex]}`
          : question.answerLabelOverride ?? 'Phụ thuộc hình gốc trên LMS';
      const userChoice =
        userChoiceIndex !== null
          ? `${String.fromCharCode(97 + userChoiceIndex)}. ${question.options[userChoiceIndex]}`
          : undefined;

      const res = await fetch('/api/ai/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: question.prompt,
          options: question.options,
          correctAnswer,
          explanation: question.explanation,
          chapterTitle: CHAPTERS_BY_ID[question.chapter]?.title ?? '',
          userChoice,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        explanation?: string;
        error?: string;
      };

      if (!res.ok) {
        setError(
          data.error ||
            'Không thể kết nối dịch vụ giải thích nâng cao lúc này. Bạn vẫn có thể ôn đầy đủ từ giải thích PDF.'
        );
        return;
      }

      setContent(data.explanation ?? null);
    } catch {
      setError(
        'Đang ngoại tuyến hoặc không kết nối được máy chủ. Dữ liệu giải thích gốc từ PDF vẫn luôn sẵn sàng.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mt-4 border-t border-slate-200 pt-4 dark:border-slate-700/70">
      {!content && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleRequest}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-semibold text-sky-800 transition-colors hover:bg-sky-100 disabled:opacity-60 dark:border-sky-800/80 dark:bg-sky-950/60 dark:text-sky-300 dark:hover:bg-sky-900/60 whitespace-nowrap shrink-0"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <BookOpenCheck className="h-3.5 w-3.5" />
            )}
            <span>
              {loading ? 'Đang phân tích sâu...' : 'Giải thích sâu hơn bằng AI'}
            </span>
          </button>

          {!aiAvailable && (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Cần cấu hình khóa máy chủ nếu muốn dùng phân tích nâng cao (offline vẫn dùng tốt).
            </span>
          )}
        </div>
      )}

      {error && (
        <div className="mt-3 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {content && (
        <div className="mt-2 rounded-lg border border-sky-200/80 bg-sky-50/70 p-4 dark:border-sky-900/80 dark:bg-sky-950/40">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-sky-900 dark:text-sky-200">
              Phân tích chuyên sâu & mẹo tránh bẫy
            </span>
            <button
              type="button"
              onClick={handleRequest}
              disabled={loading}
              className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:underline disabled:opacity-60 dark:text-sky-300 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
              <span>Tạo lại</span>
            </button>
          </div>
          <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-200">
            {content}
          </div>
        </div>
      )}
    </div>
  );
};
