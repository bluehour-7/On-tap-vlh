import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, Copy } from 'lucide-react';
import { CHAPTERS_BY_ID } from '../data/questions';
import { Question } from '../types';
import { DisplayOption } from '../utils/quiz';

interface AiExplainPanelProps {
  question: Question;
  displayOptions?: DisplayOption[];
  userChoiceIndex: number | null;
  aiEnabled?: boolean;
}

export function buildAiPrompt(
  question: Question,
  displayOptions: DisplayOption[] | undefined,
  userChoiceIndex: number | null
): string {
  const chapter = CHAPTERS_BY_ID[question.chapter];
  const chapterTitle = chapter ? `: ${chapter.title}` : '';
  const optionsList: DisplayOption[] =
    displayOptions && displayOptions.length > 0
      ? displayOptions
      : question.options.map((text, idx) => ({
          label: String.fromCharCode(65 + idx),
          text,
          originalIndex: idx,
          displayIndex: idx,
        }));

  const headerParts = [
    `Môn: Vật liệu học — Chương ${question.chapter}${chapterTitle}`,
    `Câu ${question.id}${question.originalId ? ` (${question.originalId} gốc)` : ''}${
      question.missingImage ? ' [Thiếu hình gốc]' : ''
    }`,
  ];

  const optionLines = optionsList.map(
    (opt) => `${opt.label}. ${opt.text}`
  );

  const correctOption =
    question.correctIndex !== null
      ? optionsList.find((o) => o.originalIndex === question.correctIndex)
      : undefined;
  const correctAnswerLine = correctOption
    ? `${correctOption.label}. ${correctOption.text}`
    : question.answerLabelOverride ?? 'Phụ thuộc hình gốc trên LMS';

  const answerLines = [`Đáp án đúng theo tài liệu: ${correctAnswerLine}`];

  if (userChoiceIndex !== null) {
    const userOption = optionsList.find(
      (o) => o.originalIndex === userChoiceIndex
    );
    const userText = userOption
      ? `${userOption.label}. ${userOption.text}`
      : question.options[userChoiceIndex] ?? '';
    if (userText) {
      answerLines.push(`Đáp án tôi đã chọn: ${userText}`);
    }
  }

  const lines = [
    ...headerParts,
    '',
    `Đề bài: ${question.prompt}`,
    ...optionLines,
    '',
    ...answerLines,
    '',
    'Hãy giải thích ngắn gọn, dễ hiểu:',
    '1. Vì sao đáp án đúng là chính xác.',
    '2. Vì sao các phương án còn lại sai.',
    '3. Chỉ ra bẫy thường gặp (nếu có) và mẹo nhớ nhanh.',
  ];

  return lines.join('\n');
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below for restricted clipboard contexts / iframes
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export const AiExplainPanel: React.FC<AiExplainPanelProps> = ({
  question,
  displayOptions,
  userChoiceIndex,
  aiEnabled = true,
}) => {
  const [status, setStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  if (!aiEnabled) return null;

  const handleCopy = async () => {
    const prompt = buildAiPrompt(question, displayOptions, userChoiceIndex);
    const ok = await copyTextToClipboard(prompt);

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }

    setStatus(ok ? 'copied' : 'error');
    timerRef.current = window.setTimeout(() => {
      setStatus('idle');
      timerRef.current = null;
    }, 2000);
  };

  return (
    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-3 dark:border-slate-700/70">
      <button
        type="button"
        onClick={handleCopy}
        className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${
          status === 'copied'
            ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
            : status === 'error'
            ? 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
            : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300 hover:bg-sky-50/70 hover:text-sky-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-sky-700 dark:hover:bg-sky-950/50 dark:hover:text-sky-300'
        }`}
      >
        {status === 'copied' ? (
          <>
            <Check className="h-3.5 w-3.5" />
            <span>Đã copy</span>
          </>
        ) : status === 'error' ? (
          <>
            <AlertCircle className="h-3.5 w-3.5" />
            <span>Không thể copy</span>
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5" />
            <span>Copy prompt hỏi AI</span>
          </>
        )}
      </button>

      {status === 'error' && (
        <span className="text-xs text-rose-700 dark:text-rose-300">
          Trình duyệt chặn truy cập clipboard, hãy thử lại.
        </span>
      )}
    </div>
  );
};
