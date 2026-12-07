import { Fragment, useState } from 'react';
import { ChevronDown, ChevronUp, Trash2 } from 'lucide-react';
import { SessionSummary } from '../types/math';
import {
  calculateChapterTestXp,
  calculatePracticeSessionXp,
} from '../utils/learnerJourney';

interface SessionLogProps {
  sessions: SessionSummary[];
  onClearHistory: () => void;
}

function getSessionXpEarned(session: SessionSummary): number {
  if (session.id?.startsWith('class-quiz-')) {
    const classMatch = (session.operationsLabel || '').match(/(\d+)/);
    const classNum = classMatch ? Math.min(12, Math.max(1, Number(classMatch[1]))) : 6;
    return calculateChapterTestXp(classNum, session.correctCount, session.totalSums).xpEarned;
  }
  return calculatePracticeSessionXp(session).xpEarned;
}

export function SessionLog({ sessions, onClearHistory }: SessionLogProps) {
  const [expandedId, setExpandedId] = useState<string | null>(
    sessions.length > 0 ? sessions[0].id : null
  );

  if (sessions.length === 0) {
    return (
      <section
        aria-label="Practice session log"
        className="rounded-xl border border-slate-200 bg-white p-10 text-center"
      >
        <h2 className="text-lg font-semibold text-slate-900">No Completed Sets Yet</h2>
        <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
          Finish a practice set in the Practice tab to record your accuracy, speed, XP gained, and
          answer history here.
        </p>
      </section>
    );
  }

  return (
    <section
      aria-label="Practice session log"
      className="rounded-xl border border-slate-200 bg-white overflow-hidden"
    >
      <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Completed Practice Sets</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {sessions.length} {sessions.length === 1 ? 'session' : 'sessions'} recorded this visit
          </p>
        </div>
        <button
          type="button"
          onClick={onClearHistory}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          Clear Log
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
            <tr>
              <th className="px-6 py-3">Time</th>
              <th className="px-6 py-3">Topic</th>
              <th className="px-6 py-3">Range</th>
              <th className="px-6 py-3 text-right">Score</th>
              <th className="px-6 py-3 text-right">Accuracy</th>
              <th className="px-6 py-3 text-right">Avg Pace</th>
              <th className="px-6 py-3 text-right">XP Gained</th>
              <th className="px-6 py-3 text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {sessions.map((session) => {
              const isExpanded = expandedId === session.id;
              const xpEarned = getSessionXpEarned(session);
              return (
                <Fragment key={session.id}>
                  <tr className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {session.completedAt}
                    </td>
                    <td className="px-6 py-3.5 font-medium text-slate-900">
                      {session.operationsLabel}
                    </td>
                    <td className="px-6 py-3.5 font-mono text-xs text-slate-600 tabular-nums">
                      {session.rangeLabel}
                    </td>
                    <td className="px-6 py-3.5 text-right font-mono font-medium text-slate-900 tabular-nums">
                      {session.correctCount}/{session.totalSums}
                    </td>
                    <td className="px-6 py-3.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {session.accuracyPercent}%
                    </td>
                    <td className="px-6 py-3.5 text-right font-mono text-xs text-slate-600 tabular-nums">
                      {(session.avgTimeMs / 1000).toFixed(1)}s
                    </td>
                    <td className="px-6 py-3.5 text-right font-mono font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                      +{xpEarned} XP
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : session.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap"
                      >
                        {isExpanded ? 'Hide' : 'View'}
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </td>
                  </tr>
                  {isExpanded && (
                    <tr key={`${session.id}-detail`} className="bg-slate-50/60">
                      <td colSpan={8} className="px-6 py-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                          {session.attempts.map((a, idx) => (
                            <div
                              key={a.sumId}
                              className="flex items-center justify-between rounded-md border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs tabular-nums"
                            >
                              <span className="text-slate-800">
                                {idx + 1}.{' '}
                                {a.hasEqualsInExpression
                                  ? a.expression
                                  : `${a.expression} = ${a.correctAnswer}`}
                              </span>
                              <span
                                className={
                                  a.isCorrect
                                    ? 'font-semibold text-emerald-700'
                                    : 'font-semibold text-red-700'
                                }
                              >
                                {a.isCorrect ? 'OK' : `Ans: ${a.userAnswer}`}
                              </span>
                            </div>
                          ))}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
