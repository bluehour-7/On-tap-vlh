import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Download,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { CHAPTERS, QUESTIONS } from '../data/questions';
import { ProgressData } from '../types';
import { formatDateTime } from '../utils/quiz';
import { exportProgressToJson } from '../utils/storage';
import { ConfirmModal } from './ConfirmModal';

interface StatsViewProps {
  progress: ProgressData;
  onPracticeChapter: (chapterId: number) => void;
  onPracticeMissingImages: () => void;
  onReviewExamWrong: (wrongIds: number[], title: string) => void;
  onResetProgress: () => void;
  onImportProgress: (rawJson: string) => boolean;
}

export const StatsView: React.FC<StatsViewProps> = ({
  progress,
  onPracticeChapter,
  onPracticeMissingImages,
  onReviewExamWrong,
  onResetProgress,
  onImportProgress,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [importStatus, setImportStatus] = useState<{
    kind: 'ok' | 'err';
    message: string;
  } | null>(null);

  const summary = useMemo(() => {
    const entries = Object.values(progress.stats);
    const totalAttempts = entries.reduce((acc, s) => acc + s.attempts, 0);
    const totalCorrect = entries.reduce((acc, s) => acc + s.correctCount, 0);
    const uniqueAnswered = entries.filter((s) => s.attempts > 0).length;
    const accuracy =
      totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;

    return { totalAttempts, totalCorrect, uniqueAnswered, accuracy };
  }, [progress.stats]);

  const chapterMetrics = useMemo(() => {
    return CHAPTERS.map((ch) => {
      const chQs = QUESTIONS.filter((q) => q.chapter === ch.id);
      let attempts = 0;
      let correct = 0;
      let wrongInQueue = 0;
      let answered = 0;

      for (const q of chQs) {
        const st = progress.stats[q.id];
        if (st && st.attempts > 0) {
          answered += 1;
          attempts += st.attempts;
          correct += st.correctCount;
        }
        if (progress.wrongIds.includes(q.id)) {
          wrongInQueue += 1;
        }
      }

      const accuracy =
        attempts > 0 ? Math.round((correct / attempts) * 100) : null;

      return {
        ...ch,
        answered,
        attempts,
        correct,
        wrongInQueue,
        accuracy,
      };
    });
  }, [progress.stats, progress.wrongIds]);

  const weakestChapter = useMemo(() => {
    const attempted = chapterMetrics.filter((c) => c.accuracy !== null);
    if (attempted.length === 0) return null;
    return [...attempted].sort((a, b) => (a.accuracy ?? 100) - (b.accuracy ?? 100))[0];
  }, [chapterMetrics]);

  // SVG Radar geometry (8 axes)
  const radar = useMemo(() => {
    const cx = 140;
    const cy = 140;
    const radius = 96;
    const n = chapterMetrics.length;

    const pointAt = (i: number, ratio: number) => {
      const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
      return {
        x: cx + Math.cos(angle) * radius * ratio,
        y: cy + Math.sin(angle) * radius * ratio,
      };
    };

    const gridPolygons = [0.25, 0.5, 0.75, 1].map((r) =>
      chapterMetrics
        .map((_, i) => {
          const p = pointAt(i, r);
          return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
        })
        .join(' ')
    );

    const dataPolygon = chapterMetrics
      .map((c, i) => {
        const ratio = c.accuracy !== null ? Math.max(0.08, c.accuracy / 100) : 0.05;
        const p = pointAt(i, ratio);
        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      })
      .join(' ');

    const axes = chapterMetrics.map((c, i) => ({
      chapter: c.id,
      accuracy: c.accuracy,
      outer: pointAt(i, 1),
      label: pointAt(i, 1.2),
      dot: pointAt(i, c.accuracy !== null ? Math.max(0.08, c.accuracy / 100) : 0.05),
    }));

    return { cx, cy, gridPolygons, dataPolygon, axes };
  }, [chapterMetrics]);

  const specialQuestions = useMemo(
    () => QUESTIONS.filter((q) => q.missingImage || q.note),
    []
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = onImportProgress(String(reader.result ?? ''));
      setImportStatus(
        ok
          ? { kind: 'ok', message: 'Đã khôi phục dữ liệu tiến độ từ file JSON.' }
          : { kind: 'err', message: 'File JSON không hợp lệ hoặc bị hỏng.' }
      );
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Top KPI strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Câu đã luyện
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {summary.uniqueAnswered} / {QUESTIONS.length}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Tỷ lệ đúng chung
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-sky-700 dark:text-sky-400">
            {summary.totalAttempts > 0 ? `${summary.accuracy}%` : '—'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Câu cần ôn lại
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
            {progress.wrongIds.length}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Lượt thi thử đã làm
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {progress.examHistory.length}
          </p>
        </div>
      </div>

      {/* Weakness Radar + Chapter Bar Breakdown */}
      <div className="grid gap-6 lg:grid-cols-[320px_1fr] lg:items-stretch">
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Biểu đồ năng lực 8 chương
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Tỷ lệ trả lời đúng (%) theo từng chương học.
            </p>
          </div>

          <div className="my-4 flex items-center justify-center">
            <svg
              viewBox="0 0 280 280"
              className="h-64 w-64 max-w-full"
              role="img"
              aria-label="Biểu đồ radar tỷ lệ đúng theo 8 chương"
            >
              {radar.gridPolygons.map((pts, i) => (
                <polygon
                  key={i}
                  points={pts}
                  fill="none"
                  className="stroke-slate-200 dark:stroke-slate-700"
                  strokeWidth="1"
                />
              ))}

              {radar.axes.map((ax) => (
                <line
                  key={ax.chapter}
                  x1={radar.cx}
                  y1={radar.cy}
                  x2={ax.outer.x}
                  y2={ax.outer.y}
                  className="stroke-slate-200 dark:stroke-slate-700"
                  strokeWidth="1"
                />
              ))}

              <polygon
                points={radar.dataPolygon}
                className="fill-sky-500/20 stroke-sky-600 dark:fill-sky-400/20 dark:stroke-sky-400"
                strokeWidth="2"
              />

              {radar.axes.map((ax) => (
                <g key={`label-${ax.chapter}`}>
                  <circle
                    cx={ax.dot.x}
                    cy={ax.dot.y}
                    r="3.5"
                    className="fill-sky-700 dark:fill-sky-400"
                  />
                  <text
                    x={ax.label.x}
                    y={ax.label.y}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className="fill-slate-600 font-mono text-[11px] font-semibold dark:fill-slate-300"
                  >
                    C{ax.chapter}
                  </text>
                </g>
              ))}
            </svg>
          </div>

          {weakestChapter ? (
            <button
              type="button"
              onClick={() => onPracticeChapter(weakestChapter.id)}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-sky-700 px-4 text-xs font-semibold text-white transition-colors hover:bg-sky-800 dark:bg-sky-600 dark:hover:bg-sky-500 whitespace-nowrap"
            >
              <span>
                Luyện chương yếu nhất (C{weakestChapter.id} · {weakestChapter.accuracy}%)
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <p className="text-center text-xs text-slate-500 dark:text-slate-400">
              Làm vài câu ở chế độ Luyện tập để hiển thị chương yếu nhất.
            </p>
          )}
        </div>

        {/* Chapter horizontal bars */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Tiến độ chi tiết theo từng chương
          </h2>
          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {chapterMetrics.map((ch) => (
              <div key={ch.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <button
                    type="button"
                    onClick={() => onPracticeChapter(ch.id)}
                    className="font-medium text-slate-800 hover:text-sky-700 hover:underline dark:text-slate-200 dark:hover:text-sky-400 text-left"
                  >
                    Chương {ch.id}: {ch.shortTitle}
                  </button>
                  <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
                    <span className="text-slate-500 dark:text-slate-400">
                      {ch.answered}/{ch.count} câu
                    </span>
                    {ch.wrongInQueue > 0 && (
                      <span className="font-medium text-rose-600 dark:text-rose-400">
                        {ch.wrongInQueue} sai
                      </span>
                    )}
                    <span className="w-10 text-right font-semibold text-slate-900 dark:text-slate-100">
                      {ch.accuracy !== null ? `${ch.accuracy}%` : '—'}
                    </span>
                  </div>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all ${
                      ch.accuracy === null
                        ? 'bg-slate-300 dark:bg-slate-700'
                        : ch.accuracy >= 75
                        ? 'bg-emerald-500'
                        : ch.accuracy >= 50
                        ? 'bg-amber-500'
                        : 'bg-rose-500'
                    }`}
                    style={{ width: `${ch.accuracy ?? 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Transparency note for special / missing-image questions */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Danh sách câu cần lưu ý từ file PDF gốc ({specialQuestions.length} câu)
            </h2>
          </div>
          <button
            type="button"
            onClick={onPracticeMissingImages}
            className="text-xs font-semibold text-sky-700 hover:underline dark:text-sky-400 whitespace-nowrap shrink-0"
          >
            Mở riêng 4 câu [Thiếu hình gốc]
          </button>
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[540px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-2 pr-4 font-medium">Câu hỏi</th>
                <th className="py-2 pr-4 font-medium">Chương</th>
                <th className="py-2 pr-4 font-medium">Trạng thái</th>
                <th className="py-2 font-medium">Ghi chú minh bạch</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {specialQuestions.map((q) => (
                <tr key={q.id}>
                  <td className="py-2.5 pr-4 font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100 whitespace-nowrap">
                    Câu {q.id} ({q.originalId})
                  </td>
                  <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    Chương {q.chapter}
                  </td>
                  <td className="py-2.5 pr-4 whitespace-nowrap">
                    {q.answerDependsOnImage ? (
                      <span className="font-semibold text-amber-700 dark:text-amber-400">
                        Thiếu hình · Không cố định key
                      </span>
                    ) : q.missingImage ? (
                      <span className="font-medium text-amber-700 dark:text-amber-400">
                        Thiếu hình · Có đáp án ({String.fromCharCode(97 + (q.correctIndex ?? 0))})
                      </span>
                    ) : (
                      <span className="text-sky-700 dark:text-sky-400">
                        Lưu ý LMS · Có đáp án
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 text-slate-600 dark:text-slate-300">
                    {q.note}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Exam History */}
      {progress.examHistory.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Lịch sử các lần thi thử ({progress.examHistory.length})
          </h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[500px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2 pr-4 font-medium">Thời gian</th>
                  <th className="py-2 pr-4 font-medium">Chế độ</th>
                  <th className="py-2 pr-4 font-medium">Điểm</th>
                  <th className="py-2 pr-4 font-medium">Đúng / Tổng</th>
                  <th className="py-2 font-medium text-right">Hành động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {progress.examHistory.map((ex) => (
                  <tr key={ex.id}>
                    <td className="py-2.5 pr-4 text-slate-600 tabular-nums dark:text-slate-300">
                      {formatDateTime(ex.completedAt)}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-300">
                      {ex.mode === 'balanced' ? 'Cân bằng 8 chương' : 'Ngẫu nhiên thuần'}
                    </td>
                    <td className="py-2.5 pr-4 font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {ex.score10.toFixed(1)}
                    </td>
                    <td className="py-2.5 pr-4 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {ex.correctCount}/{ex.gradedQuestions} ({ex.percentage}%)
                    </td>
                    <td className="py-2.5 text-right">
                      {ex.wrongQuestionIds.length > 0 ? (
                        <button
                          type="button"
                          onClick={() =>
                            onReviewExamWrong(
                              ex.wrongQuestionIds,
                              `Câu sai bài thi (${ex.score10.toFixed(1)} điểm)`
                            )
                          }
                          className="font-medium text-sky-700 hover:underline dark:text-sky-400 whitespace-nowrap"
                        >
                          Ôn {ex.wrongQuestionIds.length} câu sai
                        </button>
                      ) : (
                        <span className="text-emerald-700 dark:text-emerald-400">
                          Đúng hết
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Backup / Restore / Reset */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Quản lý dữ liệu tiến độ (LocalStorage)
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Tiến độ học tập được lưu tự động trên trình duyệt này. Bạn có thể xuất JSON để sao lưu hoặc chuyển sang thiết bị khác.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => exportProgressToJson(progress)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Xuất JSON tiến độ</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Nhập JSON tiến độ</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 text-xs font-medium text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300 dark:hover:bg-rose-900/50 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset tiến độ</span>
          </button>
        </div>

        {importStatus && (
          <p
            className={`mt-3 text-xs font-medium ${
              importStatus.kind === 'ok'
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {importStatus.message}
          </p>
        )}
      </div>

      <ConfirmModal
        open={confirmResetOpen}
        title="Xóa toàn bộ tiến độ học tập?"
        description="Hành động này sẽ xóa lịch sử làm bài, danh sách câu sai, câu đã đánh dấu và kết quả thi thử đã lưu trên trình duyệt này."
        confirmLabel="Xóa và đặt lại"
        cancelLabel="Giữ lại"
        destructive
        onConfirm={() => {
          onResetProgress();
          setConfirmResetOpen(false);
        }}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  );
};
