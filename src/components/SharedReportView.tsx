import { ArrowLeft, Target, Zap } from 'lucide-react';
import { SharedTestPayload } from '../types/curriculum';

interface SharedReportViewProps {
  report: SharedTestPayload;
  onDismiss: () => void;
}

function formatTotalSeconds(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function SharedReportView({ report, onDismiss }: SharedReportViewProps) {
  return (
    <section
      aria-label="Shared test report"
      className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-6 sm:p-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="text-xs font-medium text-slate-500">
            Shared SumCraft Test Report · {report.className} · {report.board} · {report.date}
          </div>
          <h2 className="mt-1.5 text-2xl font-bold text-slate-900">{report.topicTitle}</h2>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Try Class Study Yourself
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 py-6 border-b border-slate-200">
        <div>
          <div className="text-xs font-medium text-slate-500">Score</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {report.correctCount}/{report.totalAttempted}
          </div>
        </div>
        <div>
          <div className="text-xs font-medium text-slate-500">Precision</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {report.precisionPercent}%
          </div>
        </div>
        <div>
          <div className="text-xs font-medium text-slate-500">Average Pace</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {report.avgTimeSeconds}s / q
          </div>
        </div>
        <div>
          <div className="text-xs font-medium text-slate-500">Total Time</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatTotalSeconds(report.totalTimeSeconds)}
          </div>
        </div>
      </div>

      <div className="mt-6 space-y-5">
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
            <Target className="h-4 w-4" aria-hidden="true" />
            Topic Recommended for Speed Improvement
          </div>
          <div className="mt-1 text-base font-bold text-slate-900">{report.focusSubtopic}</div>
        </div>

        {report.speedTips.length > 0 && (
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 mb-2">
              <Zap className="h-4 w-4 text-blue-600" aria-hidden="true" />
              Speed Tips
            </div>
            <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
              {report.speedTips.map((tip, i) => (
                <li key={i}>{tip}</li>
              ))}
            </ul>
          </div>
        )}

        {report.hints.length > 0 && (
          <div>
            <div className="text-xs font-semibold text-slate-800 mb-2">Study Hints</div>
            <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
              {report.hints.map((hint, i) => (
                <li key={i}>{hint}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
