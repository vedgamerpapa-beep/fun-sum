import { useState } from 'react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Link2,
  Printer,
  RotateCcw,
  Share2,
  Target,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  CurriculumBoard,
  McqAttempt,
  SharedTestPayload,
  TestCoachingReport,
} from '../types/curriculum';
import { calculateChapterTestXp } from '../utils/learnerJourney';

interface TestSummaryStageProps {
  classNumber?: number;
  classNameLabel: string;
  board: CurriculumBoard;
  topicTitle: string;
  attempts: McqAttempt[];
  totalTimeMs: number;
  coaching: TestCoachingReport | null;
  isLoadingCoaching: boolean;
  coachingError: string | null;
  isGeneratingQuiz?: boolean;
  quizError?: string | null;
  onRetryCoaching: () => void;
  onReviewSheetPage: (pageNumber: number) => void;
  onRetakeQuiz: () => void;
  onBackToTopics: () => void;
  onViewChapterRecords?: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function encodeSharedPayload(payload: SharedTestPayload): string {
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeSharedPayload(encoded: string): SharedTestPayload | null {
  try {
    const padded = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as SharedTestPayload;
    if (parsed && parsed.v === 1 && typeof parsed.topicTitle === 'string') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function TestSummaryStage({
  classNumber,
  classNameLabel,
  board,
  topicTitle,
  attempts,
  totalTimeMs,
  coaching,
  isLoadingCoaching,
  coachingError,
  isGeneratingQuiz = false,
  quizError = null,
  onRetryCoaching,
  onReviewSheetPage,
  onRetakeQuiz,
  onBackToTopics,
  onViewChapterRecords,
}: TestSummaryStageProps) {
  const [copiedType, setCopiedType] = useState<'text' | 'link' | null>(null);

  const totalAttempted = attempts.length;
  const correctCount = attempts.filter((a) => a.isCorrect).length;
  const precisionPercent =
    totalAttempted > 0 ? Math.round((correctCount / totalAttempted) * 100) : 0;
  const avgTimeSeconds =
    totalAttempted > 0
      ? Number((attempts.reduce((acc, a) => acc + a.timeMs, 0) / totalAttempted / 1000).toFixed(1))
      : 0;
  const resolvedClassNum = (() => {
    if (classNumber && classNumber >= 1 && classNumber <= 12) return classNumber;
    const match = classNameLabel.match(/(\d+)/);
    return match ? Math.min(12, Math.max(1, Number(match[1]))) : 6;
  })();
  const xpInfo = calculateChapterTestXp(resolvedClassNum, correctCount, totalAttempted);

  // Deterministic fallback subtopic calculation while coaching loads
  const subtopicStats = new Map<string, { wrong: number; totalMs: number; count: number; page: number }>();
  for (const a of attempts) {
    const cur = subtopicStats.get(a.subtopic) ?? {
      wrong: 0,
      totalMs: 0,
      count: 0,
      page: a.sheetPageRef,
    };
    cur.wrong += a.isCorrect ? 0 : 1;
    cur.totalMs += a.timeMs;
    cur.count += 1;
    subtopicStats.set(a.subtopic, cur);
  }
  let fallbackFocus = topicTitle;
  let fallbackPage = 1;
  let highestPriority = -1;
  subtopicStats.forEach((stat, name) => {
    const priority = stat.wrong * 100 + stat.totalMs / stat.count / 1000;
    if (priority > highestPriority) {
      highestPriority = priority;
      fallbackFocus = name;
      fallbackPage = stat.page;
    }
  });

  const focusSubtopic = coaching?.focusSubtopic || fallbackFocus;
  const recommendedPage = coaching?.recommendedSheetPage || fallbackPage;

  const buildShareText = () => {
    const lines = [
      `SumCraft Test Report — ${classNameLabel} (${board})`,
      `Topic: ${topicTitle}`,
      `Score: ${correctCount} out of ${totalAttempted} attempted (${precisionPercent}% precision)`,
      `XP Gained: +${xpInfo.xpEarned} XP (Class ${resolvedClassNum} · ${xpInfo.multiplier}×)`,
      `Average Time: ${avgTimeSeconds}s per question (Total ${formatDuration(totalTimeMs)})`,
      `Topic to Work On Next: ${focusSubtopic}`,
    ];
    if (coaching?.speedTips?.length) {
      lines.push('', 'Tips to Solve Faster:', ...coaching.speedTips.map((t) => `- ${t}`));
    }
    if (coaching?.hints?.length) {
      lines.push('', 'Key Hints:', ...coaching.hints.map((h) => `- ${h}`));
    }
    return lines.join('\n');
  };

  const buildShareUrl = () => {
    const payload: SharedTestPayload = {
      v: 1,
      className: classNameLabel,
      board,
      topicTitle,
      date: new Date().toLocaleDateString(),
      correctCount,
      totalAttempted,
      precisionPercent,
      avgTimeSeconds,
      totalTimeSeconds: Math.round(totalTimeMs / 1000),
      focusSubtopic,
      speedTips: coaching?.speedTips ?? [],
      hints: coaching?.hints ?? [],
    };
    const encoded = encodeSharedPayload(payload);
    return `${window.location.origin}${window.location.pathname}#report=${encoded}`;
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(buildShareText());
      setCopiedType('text');
      window.setTimeout(() => setCopiedType(null), 2000);
    } catch {
      setCopiedType(null);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(buildShareUrl());
      setCopiedType('link');
      window.setTimeout(() => setCopiedType(null), 2000);
    } catch {
      setCopiedType(null);
    }
  };

  const handleNativeShare = async () => {
    const shareUrl = buildShareUrl();
    if (navigator.share) {
      try {
        await navigator.share({
          title: `SumCraft ${classNameLabel} Test: ${topicTitle}`,
          text: buildShareText(),
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to copy link if user cancels native share
      }
    }
    await handleCopyLink();
  };

  return (
    <section aria-label="Completed topic test summary" className="space-y-6">
      {/* Main Score & Share Prompt Card */}
      <div className="print-sheet rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="border-b border-slate-200 pb-6">
          <div className="text-xs font-medium text-slate-500">
            {classNameLabel} · {board} · {topicTitle}
          </div>
          <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900">
            You got {correctCount} out of {totalAttempted} attempted
          </h2>
          {coaching?.overallFeedback && (
            <p className="mt-2 text-sm text-slate-600 max-w-2xl leading-relaxed">
              {coaching.overallFeedback}
            </p>
          )}
        </div>

        {/* 5-Column Quantitative Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-6 py-6 border-b border-slate-200">
          <div>
            <div className="text-xs font-medium text-slate-500">Marks Obtained</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {correctCount}/{totalAttempted}
            </div>
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Precision</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {precisionPercent}%
            </div>
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Average Time Taken</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {avgTimeSeconds}s / q
            </div>
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Total Time</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {formatDuration(totalTimeMs)}
            </div>
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">XP Gained</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
              +{xpInfo.xpEarned} XP
            </div>
            <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
              Class {resolvedClassNum} ({xpInfo.multiplier}×)
            </div>
          </div>
        </div>

        {/* Share Your Test Banner */}
        <div className="no-print mt-6 rounded-xl border border-slate-200 bg-slate-50/70 p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Share the test you have done so far
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                Send your score, average pace, precision, and study focus to a parent, teacher, or friend.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleNativeShare}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                Share Test
              </button>
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                {copiedType === 'link' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    Link Copied
                  </>
                ) : (
                  <>
                    <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy Share Link
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleCopyText}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                {copiedType === 'text' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    Summary Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy Summary
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                Print Report
              </button>
            </div>
          </div>
        </div>

        {/* Hints, Tips to Solve Faster, & Topic to Work On */}
        <div className="mt-6 space-y-5">
          {isLoadingCoaching && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">
              Analyzing your precision, average time per question, and mistakes to prepare personalized speed tips and focus areas...
            </div>
          )}

          {coachingError && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-red-800">
              <span>{coachingError}</span>
              <button
                type="button"
                onClick={onRetryCoaching}
                className="rounded-md border border-red-300 bg-white px-3 py-1.5 font-semibold text-red-800 hover:bg-red-50"
              >
                Retry Analysis
              </button>
            </div>
          )}

          {/* Priority Focus Topic */}
          <div className="rounded-xl border border-slate-200 p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-xl">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
                  <Target className="h-4 w-4" aria-hidden="true" />
                  Topic to Work On to Solve Even Faster
                </div>
                <h3 className="mt-1.5 text-lg font-bold text-slate-900">
                  {focusSubtopic}
                </h3>
                <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                  {coaching?.focusReason ||
                    'Reviewing the core steps and shortcuts for this subtopic on the study sheet will cut down hesitation time and boost precision.'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onReviewSheetPage(recommendedPage)}
                className="no-print inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-blue-600 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100 whitespace-nowrap shrink-0"
              >
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                Review Sheet Page {recommendedPage}
              </button>
            </div>
          </div>

          {/* Hints & Speed Tips 2-Column Grid */}
          {coaching && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="rounded-xl border border-slate-200 p-5">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 mb-3">
                  <Zap className="h-4 w-4 text-blue-600" aria-hidden="true" />
                  Tips to Solve Faster
                </div>
                <ul className="space-y-2.5 text-sm text-slate-700">
                  {coaching.speedTips.map((tip, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="font-mono text-xs font-semibold text-blue-700 mt-0.5 tabular-nums">
                        {idx + 1}.
                      </span>
                      <span className="leading-relaxed">{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-slate-200 p-5">
                <div className="text-xs font-semibold text-slate-800 mb-3">
                  Targeted Hints for Next Attempt
                </div>
                <ul className="space-y-2.5 text-sm text-slate-700">
                  {coaching.hints.map((hint, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="font-mono text-xs font-semibold text-slate-500 mt-0.5 tabular-nums">
                        {idx + 1}.
                      </span>
                      <span className="leading-relaxed">{hint}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>

        {/* Question-by-Question Review */}
        <div className="mt-8 border-t border-slate-200 pt-6">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">
            Question-by-Question Breakdown
          </h3>
          <div className="space-y-3">
            {attempts.map((a) => (
              <div
                key={a.questionId}
                className="rounded-lg border border-slate-200 p-4 text-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs text-slate-500">
                      Question {a.questionNumber} · {a.subtopic} · Sheet Page {a.sheetPageRef} ·{' '}
                      <span className="font-mono tabular-nums">
                        {(a.timeMs / 1000).toFixed(1)}s
                      </span>
                    </div>
                    <div className="mt-1 font-medium text-slate-900">{a.prompt}</div>
                  </div>

                  {a.isCorrect ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 shrink-0">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Correct ({OPTION_LETTERS[a.correctIndex]})
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 shrink-0">
                      <XCircle className="h-4 w-4" aria-hidden="true" />
                      Chose {OPTION_LETTERS[a.selectedIndex]} · Answer {OPTION_LETTERS[a.correctIndex]}
                    </span>
                  )}
                </div>

                {!a.isCorrect && (
                  <div className="mt-3 border-t border-slate-100 pt-3 text-xs text-slate-700 space-y-1.5">
                    <div>
                      <strong>Correct Answer:</strong>{' '}
                      <span className="font-mono">
                        {OPTION_LETTERS[a.correctIndex]}) {a.options[a.correctIndex]}
                      </span>
                    </div>
                    <div>
                      <strong>How to solve:</strong> {a.explanation}
                    </div>
                    <ol className="list-decimal pl-4 space-y-0.5 text-slate-600">
                      {a.solutionSteps.map((s, idx) => (
                        <li key={idx}>{s}</li>
                      ))}
                    </ol>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {quizError && (
          <div
            role="alert"
            className="no-print mt-6 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800"
          >
            {quizError}
          </div>
        )}

        {/* Bottom Actions */}
        <div className="no-print mt-7 flex flex-wrap items-center gap-3 border-t border-slate-200 pt-6">
          <button
            type="button"
            onClick={onRetakeQuiz}
            disabled={isGeneratingQuiz}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-400 whitespace-nowrap shrink-0"
          >
            <RotateCcw className={`h-4 w-4 ${isGeneratingQuiz ? 'animate-spin' : ''}`} aria-hidden="true" />
            {isGeneratingQuiz ? 'Building New Test...' : 'New Questions on This Topic'}
          </button>

          <button
            type="button"
            onClick={() => onReviewSheetPage(recommendedPage)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            Re-read 10-Page Sheet
          </button>

          <button
            type="button"
            onClick={onBackToTopics}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            Change Class / Topic
          </button>

          {onViewChapterRecords && (
            <button
              type="button"
              onClick={onViewChapterRecords}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-blue-600 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-800 hover:bg-blue-100 whitespace-nowrap shrink-0"
            >
              View All Chapter Records
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
