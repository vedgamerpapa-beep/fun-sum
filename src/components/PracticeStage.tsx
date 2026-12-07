import React, { memo, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Delete,
  HelpCircle,
  RotateCcw,
  Timer,
  XCircle,
} from 'lucide-react';
import { AttemptRecord, GeneratorConfig, MathSum, SessionSummary } from '../types/math';
import {
  activateApexRankJump,
  calculatePracticeSessionXp,
  restorePreviousRankFromJump,
} from '../utils/learnerJourney';
import { formatOperationsLabel } from '../utils/mathGenerator';

interface PracticeStageProps {
  sums: MathSum[];
  config: GeneratorConfig;
  onCompleteSession: (summary: SessionSummary) => void;
  onStartNewSet: () => void;
  onPracticeMissed: (missedSums: MathSum[]) => void;
}

function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

const PracticeStopwatch = memo(function PracticeStopwatch({
  sessionStartMs,
  active,
}: {
  sessionStartMs: number;
  active: boolean;
}) {
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    setElapsedMs(0);
    if (!active) return;
    const timer = window.setInterval(() => {
      setElapsedMs(Date.now() - sessionStartMs);
    }, 500);
    return () => window.clearInterval(timer);
  }, [sessionStartMs, active]);

  return (
    <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-slate-700">
      <Timer className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
      {formatDuration(elapsedMs)}
    </span>
  );
});

export function PracticeStage({
  sums,
  config,
  onCompleteSession,
  onStartNewSet,
  onPracticeMissed,
}: PracticeStageProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [inputValue, setInputValue] = useState('');
  const [checkedState, setCheckedState] = useState<'idle' | 'correct' | 'incorrect'>('idle');
  const [showSteps, setShowSteps] = useState(false);
  const [showKeypad, setShowKeypad] = useState(false);
  const [streak, setStreak] = useState(0);
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [isFinished, setIsFinished] = useState(false);
  const [rankNotice, setRankNotice] = useState<{
    kind: 'apex' | 'restored';
    message: string;
  } | null>(null);

  const [sessionStartMs, setSessionStartMs] = useState<number>(() => Date.now());
  const sumStartRef = useRef<number>(Date.now());
  const sessionStartRef = useRef<number>(sessionStartMs);
  const inputRef = useRef<HTMLInputElement>(null);

  // Reset state whenever a new batch of sums arrives
  useEffect(() => {
    setCurrentIndex(0);
    setInputValue('');
    setCheckedState('idle');
    setShowSteps(false);
    setStreak(0);
    setAttempts([]);
    setIsFinished(false);
    setRankNotice(null);
    const now = Date.now();
    sumStartRef.current = now;
    sessionStartRef.current = now;
    setSessionStartMs(now);
    inputRef.current?.focus();
  }, [sums]);

  const currentSum = sums[currentIndex];
  const progressPercent = sums.length > 0 ? Math.round((attempts.length / sums.length) * 100) : 0;

  const submitAnswer = () => {
    if (!currentSum || checkedState !== 'idle') return;
    const trimmed = inputValue.trim();
    if (trimmed === '' || trimmed === '-') return;

    if (trimmed === '7889449384') {
      const res = activateApexRankJump();
      setInputValue('');
      setRankNotice({
        kind: 'apex',
        message: `Rank jumped from Level ${res.previousLevel} to Level 50 — ${res.title}. Journey icon is now outlined in gold.`,
      });
      window.setTimeout(() => inputRef.current?.focus(), 20);
      return;
    }

    if (trimmed === '9889449384') {
      const res = restorePreviousRankFromJump();
      setInputValue('');
      setRankNotice({
        kind: 'restored',
        message: `Restored to previous rank: Level ${res.restoredLevel} — ${res.restoredTitle}.`,
      });
      window.setTimeout(() => inputRef.current?.focus(), 20);
      return;
    }

    const parsed = Number(trimmed);
    if (Number.isNaN(parsed)) return;

    const isCorrect = parsed === currentSum.answer;
    const now = Date.now();
    const timeTaken = now - sumStartRef.current;

    const record: AttemptRecord = {
      sumId: currentSum.id,
      expression: currentSum.expression,
      hasEqualsInExpression: currentSum.hasEqualsInExpression,
      userAnswer: parsed,
      correctAnswer: currentSum.answer,
      isCorrect,
      timeMs: timeTaken,
    };

    setAttempts((prev) => [...prev, record]);
    setCheckedState(isCorrect ? 'correct' : 'incorrect');
    setStreak((prev) => (isCorrect ? prev + 1 : 0));
    if (!isCorrect) {
      setShowSteps(true);
    }
  };

  const advanceToNext = () => {
    if (currentIndex + 1 >= sums.length) {
      const totalTimeMs = Date.now() - sessionStartRef.current;
      const correctCount = attempts.filter((a) => a.isCorrect).length;
      const totalSums = sums.length;
      const accuracyPercent = totalSums > 0 ? Math.round((correctCount / totalSums) * 100) : 0;

      const nowDate = new Date();
      const summary: SessionSummary = {
        id: `session-${Date.now()}`,
        completedAt: nowDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        completedAtIso: nowDate.toISOString(),
        classLevel: config.classLevel,
        operationsLabel: formatOperationsLabel(config.operations),
        rangeLabel: `${config.minNumber}–${config.maxNumber}`,
        totalSums,
        correctCount,
        accuracyPercent,
        totalTimeMs,
        avgTimeMs: totalSums > 0 ? Math.round(totalTimeMs / totalSums) : 0,
        attempts,
      };

      onCompleteSession(summary);
      setIsFinished(true);
      return;
    }

    setCurrentIndex((prev) => prev + 1);
    setInputValue('');
    setCheckedState('idle');
    setShowSteps(false);
    setRankNotice(null);
    sumStartRef.current = Date.now();
    window.setTimeout(() => inputRef.current?.focus(), 20);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (checkedState === 'idle') {
      submitAnswer();
    } else {
      advanceToNext();
    }
  };

  const handleKeypadPress = (key: string) => {
    if (checkedState !== 'idle') return;
    if (key === 'clear') {
      setInputValue('');
      return;
    }
    if (key === 'back') {
      setInputValue((prev) => prev.slice(0, -1));
      return;
    }
    if (key === '-') {
      setInputValue((prev) => (prev.startsWith('-') ? prev.slice(1) : `-${prev}`));
      return;
    }
    if (inputValue.length < 12) {
      setInputValue((prev) => prev + key);
    }
  };

  if (!currentSum) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
        <p className="text-slate-600">No sums generated yet. Click New Set to begin.</p>
      </div>
    );
  }

  if (isFinished) {
    const correctCount = attempts.filter((a) => a.isCorrect).length;
    const accuracy = sums.length > 0 ? Math.round((correctCount / sums.length) * 100) : 0;
    const totalMs = attempts.reduce((acc, a) => acc + a.timeMs, 0);
    const avgSeconds = sums.length > 0 ? (totalMs / sums.length / 1000).toFixed(1) : '0.0';
    const missedSums = sums.filter((s) =>
      attempts.some((a) => a.sumId === s.id && !a.isCorrect)
    );
    const xpInfo = calculatePracticeSessionXp({
      classLevel: config.classLevel,
      rangeLabel: `${config.minNumber}–${config.maxNumber}`,
      correctCount,
      accuracyPercent: accuracy,
      totalSums: sums.length,
    });

    return (
      <section
        aria-label="Practice set summary"
        className="rounded-xl border border-slate-200 bg-white p-8"
      >
        <div className="border-b border-slate-200 pb-6">
          <div className="text-xs font-medium text-slate-500">
            Practice Set Complete · {formatOperationsLabel(config.operations)} · Range{' '}
            {config.minNumber}–{config.maxNumber}
          </div>
          <h2 className="mt-2 text-2xl font-bold text-slate-900">
            You scored {correctCount} out of {sums.length}
          </h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 py-6 border-b border-slate-200">
          <div>
            <div className="text-xs font-medium text-slate-500">Accuracy</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {accuracy}%
            </div>
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Average Pace</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {avgSeconds}s / sum
            </div>
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Total Time</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {formatDuration(totalMs)}
            </div>
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">XP Gained</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
              +{xpInfo.xpEarned} XP
            </div>
            <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
              Class {xpInfo.classNumber} ({xpInfo.multiplier}×)
            </div>
          </div>
        </div>

        <div className="mt-6">
          <h3 className="text-sm font-semibold text-slate-800 mb-3">Answer Breakdown</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[300px] overflow-y-auto pr-1">
            {attempts.map((item, idx) => (
              <div
                key={item.sumId}
                className="flex items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm"
              >
                <div className="flex items-center gap-2.5 font-mono tabular-nums">
                  <span className="text-xs text-slate-400 w-5">{idx + 1}.</span>
                  <span className="text-slate-900 font-medium">
                    {item.hasEqualsInExpression
                      ? item.expression
                      : `${item.expression} = ${item.correctAnswer}`}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {item.isCorrect ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Correct
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700">
                      <XCircle className="h-4 w-4" aria-hidden="true" />
                      Entered {item.userAnswer}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onStartNewSet}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Generate New Set
          </button>

          {missedSums.length > 0 && (
            <button
              type="button"
              onClick={() => onPracticeMissed(missedSums)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors duration-150 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Retry {missedSums.length} Missed {missedSums.length === 1 ? 'Sum' : 'Sums'}
            </button>
          )}
        </div>
      </section>
    );
  }

  const useVertical = config.presentation === 'vertical' && Boolean(currentSum.vertical);

  return (
    <section
      aria-label="Interactive math practice"
      className="rounded-xl border border-slate-200 bg-white overflow-hidden"
    >
      {/* Clean Unboxed Metadata Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
          {config.classLevel !== null && (
            <>
              <span className="text-blue-700 font-semibold">Class {config.classLevel}</span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <span className="text-slate-800 font-semibold">
            {formatOperationsLabel(config.operations)}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            Range {config.minNumber}–{config.maxNumber}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            Sum {currentIndex + 1} of {sums.length}
          </span>
          {streak > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-700 font-semibold tabular-nums">
                Streak {streak}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
          {config.timedMode && (
            <PracticeStopwatch sessionStartMs={sessionStartMs} active={!isFinished} />
          )}
          <button
            type="button"
            onClick={() => setShowKeypad((prev) => !prev)}
            className="text-xs font-semibold text-blue-700 hover:text-blue-800 transition-colors whitespace-nowrap shrink-0"
          >
            {showKeypad ? 'Hide Keypad' : 'Show Keypad'}
          </button>
        </div>
      </div>

      {/* Hairline Progress Bar */}
      <div className="h-1 w-full bg-slate-100" role="progressbar" aria-valuenow={progressPercent} aria-valuemin={0} aria-valuemax={100}>
        <div
          className="h-full bg-blue-600 transition-transform duration-200 origin-left"
          style={{ transform: `scaleX(${progressPercent / 100})` }}
        />
      </div>

      {/* Main Focal Math Stage */}
      <div className="math-grid-bg px-6 py-10 sm:px-10 sm:py-14">
        <form onSubmit={handleFormSubmit} className="mx-auto max-w-xl">
          <div className="flex flex-col items-center justify-center min-h-[180px]">
            {useVertical && currentSum.vertical ? (
              <div className="inline-flex flex-col items-end font-mono text-4xl sm:text-5xl font-semibold tracking-tight text-slate-900 tabular-nums">
                <div className="px-3 py-1">{currentSum.vertical.top}</div>
                <div className="flex items-center gap-5 border-b-2 border-slate-900 px-3 pb-2">
                  <span className="text-blue-700">{currentSum.vertical.operator}</span>
                  <span>{currentSum.vertical.bottom}</span>
                </div>
                <div className="mt-3 w-full">
                  <input
                    ref={inputRef}
                    type="text"
                    inputMode="numeric"
                    aria-label="Your answer"
                    value={inputValue}
                    onChange={(e) => {
                      if (checkedState === 'idle') {
                        setInputValue(e.target.value.replace(/[^0-9-]/g, ''));
                      }
                    }}
                    placeholder="?"
                    readOnly={checkedState !== 'idle'}
                    className={`w-full rounded-lg border-2 bg-white px-3 py-2 text-right font-mono text-3xl sm:text-4xl font-semibold tabular-nums focus:outline-none transition-colors duration-150 ${
                      checkedState === 'correct'
                        ? 'border-emerald-600 text-emerald-700 bg-emerald-50/40'
                        : checkedState === 'incorrect'
                          ? 'border-red-600 text-red-700 bg-red-50/40'
                          : 'border-slate-300 text-slate-900 focus:border-blue-600'
                    }`}
                  />
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-4 font-mono text-3xl sm:text-5xl font-semibold tracking-tight text-slate-900 tabular-nums">
                <span>{currentSum.expression}</span>
                {!currentSum.hasEqualsInExpression && <span className="text-slate-400">=</span>}
                <input
                  ref={inputRef}
                  type="text"
                  inputMode="numeric"
                  aria-label="Your answer"
                  value={inputValue}
                  onChange={(e) => {
                    if (checkedState === 'idle') {
                      setInputValue(e.target.value.replace(/[^0-9-]/g, ''));
                    }
                  }}
                  placeholder="?"
                  readOnly={checkedState !== 'idle'}
                  className={`w-36 sm:w-44 rounded-lg border-2 bg-white px-4 py-2.5 text-center font-mono text-3xl sm:text-4xl font-semibold tabular-nums focus:outline-none transition-colors duration-150 ${
                    checkedState === 'correct'
                      ? 'border-emerald-600 text-emerald-700 bg-emerald-50/40'
                      : checkedState === 'incorrect'
                        ? 'border-red-600 text-red-700 bg-red-50/40'
                        : 'border-slate-300 text-slate-900 focus:border-blue-600'
                  }`}
                />
              </div>
            )}
          </div>

          {/* Primary Action & Feedback Row */}
          <div className="mt-8 flex flex-col items-center gap-4">
            {rankNotice && (
              <div
                role="status"
                className={`rounded-lg border px-4 py-2.5 text-xs font-semibold text-center ${
                  rankNotice.kind === 'apex'
                    ? 'border-amber-400 bg-amber-50 text-amber-900'
                    : 'border-slate-300 bg-slate-100 text-slate-800'
                }`}
              >
                {rankNotice.message}
              </div>
            )}

            {checkedState === 'idle' ? (
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="submit"
                  disabled={inputValue.trim() === '' || inputValue.trim() === '-'}
                  className="min-h-[44px] rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                >
                  Check Answer
                </button>
                <button
                  type="button"
                  onClick={() => setShowSteps((prev) => !prev)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <HelpCircle className="h-4 w-4 text-slate-500" aria-hidden="true" />
                  {showSteps ? 'Hide Steps' : 'Show Steps'}
                </button>
              </div>
            ) : (
              <div className="flex w-full flex-col items-center gap-4">
                <div
                  role="status"
                  className={`flex items-center gap-2.5 rounded-lg border px-4 py-2.5 text-sm font-semibold ${
                    checkedState === 'correct'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-red-200 bg-red-50 text-red-800'
                  }`}
                >
                  {checkedState === 'correct' ? (
                    <>
                      <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" aria-hidden="true" />
                      <span>Correct! {currentSum.answer} is right.</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="h-5 w-5 text-red-600 shrink-0" aria-hidden="true" />
                      <span>
                        Incorrect — the answer is{' '}
                        <span className="font-mono tabular-nums">{currentSum.answer}</span>.
                      </span>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="submit"
                    autoFocus
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-blue-700 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                  >
                    {currentIndex + 1 >= sums.length ? 'Finish Set' : 'Next Sum'}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSteps((prev) => !prev)}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    {showSteps ? (
                      <>
                        Hide Steps
                        <ChevronUp className="h-4 w-4" aria-hidden="true" />
                      </>
                    ) : (
                      <>
                        Show Steps
                        <ChevronDown className="h-4 w-4" aria-hidden="true" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Optional On-Screen Numeric Keypad */}
          {showKeypad && checkedState === 'idle' && (
            <div className="mx-auto mt-6 max-w-xs rounded-xl border border-slate-200 bg-white p-3">
              <div className="grid grid-cols-3 gap-2 font-mono text-lg font-semibold">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', '-', '0'].map((digit) => (
                  <button
                    key={digit}
                    type="button"
                    onClick={() => handleKeypadPress(digit)}
                    className="min-h-[44px] rounded-lg border border-slate-200 bg-slate-50 text-slate-900 transition-colors hover:bg-slate-100 active:bg-slate-200"
                  >
                    {digit}
                  </button>
                ))}
                <button
                  type="button"
                  aria-label="Backspace"
                  onClick={() => handleKeypadPress('back')}
                  className="flex min-h-[44px] items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100"
                >
                  <Delete className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </form>
      </div>

      {/* Step-by-Step Worked Solution Drawer */}
      {showSteps && (
        <div className="border-t border-slate-200 bg-slate-50/70 px-6 py-5 sm:px-10">
          <div className="mx-auto max-w-xl">
            <div className="text-xs font-semibold text-slate-700 mb-2">
              Step-by-Step Method · Hint: {currentSum.hint}
            </div>
            <ol className="space-y-1.5 text-sm text-slate-700">
              {currentSum.steps.map((step, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-semibold text-blue-700 mt-0.5 tabular-nums">
                    {idx + 1}.
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </section>
  );
}
