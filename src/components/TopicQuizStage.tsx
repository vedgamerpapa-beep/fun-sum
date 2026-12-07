import { memo, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  HelpCircle,
  Timer,
  XCircle,
  Zap,
} from 'lucide-react';
import { McqAttempt, McqQuestion } from '../types/curriculum';

interface TopicQuizStageProps {
  classNameLabel: string;
  topicTitle: string;
  questions: McqQuestion[];
  onBackToSheet: (pageRef?: number) => void;
  onFinishQuiz: (attempts: McqAttempt[], totalTimeMs: number) => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

const QuizClock = memo(function QuizClock({ startMs }: { startMs: number }) {
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    setElapsedMs(0);
    const interval = window.setInterval(() => {
      setElapsedMs(Date.now() - startMs);
    }, 500);
    return () => window.clearInterval(interval);
  }, [startMs]);

  return (
    <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-slate-700">
      <Timer className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
      {formatClock(elapsedMs)}
    </span>
  );
});

export function TopicQuizStage({
  classNameLabel,
  topicTitle,
  questions,
  onBackToSheet,
  onFinishQuiz,
}: TopicQuizStageProps) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [attempts, setAttempts] = useState<McqAttempt[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [quizStartMs, setQuizStartMs] = useState<number>(() => Date.now());

  const quizStartRef = useRef<number>(quizStartMs);
  const questionStartRef = useRef<number>(quizStartMs);
  const autoAdvanceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setCurrentIdx(0);
    setAttempts([]);
    setSelectedIdx(null);
    setShowHint(false);
    const now = Date.now();
    quizStartRef.current = now;
    questionStartRef.current = now;
    setQuizStartMs(now);

    return () => {
      if (autoAdvanceTimerRef.current !== null) {
        window.clearTimeout(autoAdvanceTimerRef.current);
      }
    };
  }, [questions]);

  const currentQuestion = questions[currentIdx];
  if (!currentQuestion) {
    return null;
  }

  const correctCount = attempts.filter((a) => a.isCorrect).length;
  const attemptedCount = attempts.length;
  const hasAnsweredCurrent = selectedIdx !== null;
  const isCurrentCorrect =
    hasAnsweredCurrent && selectedIdx === currentQuestion.correctIndex;
  const isLastQuestion = currentIdx + 1 >= questions.length;
  const progressPercent =
    questions.length > 0 ? Math.round((attemptedCount / questions.length) * 100) : 0;

  const advanceQuestion = (latestAttempts: McqAttempt[]) => {
    if (autoAdvanceTimerRef.current !== null) {
      window.clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }

    if (currentIdx + 1 >= questions.length) {
      onFinishQuiz(latestAttempts, Date.now() - quizStartRef.current);
      return;
    }

    setCurrentIdx((prev) => prev + 1);
    setSelectedIdx(null);
    setShowHint(false);
    questionStartRef.current = Date.now();
  };

  const handleSelectOption = (optionIdx: number) => {
    if (hasAnsweredCurrent) return;

    const timeMs = Date.now() - questionStartRef.current;
    const isCorrect = optionIdx === currentQuestion.correctIndex;

    const newAttempt: McqAttempt = {
      questionId: currentQuestion.id,
      questionNumber: currentQuestion.questionNumber,
      subtopic: currentQuestion.subtopic,
      sheetPageRef: currentQuestion.sheetPageRef,
      prompt: currentQuestion.prompt,
      options: currentQuestion.options,
      selectedIndex: optionIdx,
      correctIndex: currentQuestion.correctIndex,
      isCorrect,
      timeMs,
      explanation: currentQuestion.explanation,
      solutionSteps: currentQuestion.solutionSteps,
      speedTip: currentQuestion.speedTip,
    };

    const nextAttempts = [...attempts, newAttempt];
    setSelectedIdx(optionIdx);
    setAttempts(nextAttempts);

    // When answered correctly, smoothly take the student to the next question.
    // When a mistake is made, keep the solution visible so they read the answer and how to solve it.
    if (isCorrect) {
      autoAdvanceTimerRef.current = window.setTimeout(() => {
        advanceQuestion(nextAttempts);
      }, 1050);
    }
  };

  return (
    <section
      aria-label="Topic multiple choice quiz"
      className="rounded-xl border border-slate-200 bg-white overflow-hidden"
    >
      {/* Top Status & Live Score Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-600">
          <button
            type="button"
            onClick={() => {
              if (autoAdvanceTimerRef.current !== null) {
                window.clearTimeout(autoAdvanceTimerRef.current);
                autoAdvanceTimerRef.current = null;
              }
              onBackToSheet(currentQuestion.sheetPageRef);
            }}
            className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Sheet
          </button>
          <span aria-hidden="true">·</span>
          <span className="font-semibold text-slate-900">{classNameLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate max-w-[220px]">{topicTitle}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-slate-800">
            Question {currentIdx + 1} of {questions.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
          <span className="font-mono tabular-nums text-slate-900">
            Score: {correctCount} / {attemptedCount} attempted
          </span>
          <QuizClock startMs={quizStartMs} />
        </div>
      </div>

      {/* Progress Strip */}
      <div
        className="h-1 w-full bg-slate-100"
        role="progressbar"
        aria-valuenow={progressPercent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full bg-blue-600 transition-transform duration-200 origin-left"
          style={{ transform: `scaleX(${progressPercent / 100})` }}
        />
      </div>

      {/* Question Body */}
      <div className="px-6 py-8 sm:px-10 sm:py-10">
        <div className="mx-auto max-w-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 mb-3">
            <span>
              Subtopic: <strong className="text-slate-700">{currentQuestion.subtopic}</strong> ·{' '}
              {currentQuestion.thinkingSkill} · Sheet Page {currentQuestion.sheetPageRef}
            </span>
            {!hasAnsweredCurrent && (
              <button
                type="button"
                onClick={() => setShowHint((h) => !h)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
              >
                <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                {showHint ? 'Hide Hint' : 'Show Hint'}
              </button>
            )}
          </div>

          <h2 className="text-xl sm:text-2xl font-semibold text-slate-900 leading-snug">
            {currentQuestion.prompt}
          </h2>

          {showHint && !hasAnsweredCurrent && (
            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
              <strong className="text-slate-900">Hint:</strong> {currentQuestion.hint}
            </div>
          )}

          {/* 4 Options at the very end of the question */}
          <div className="mt-7 space-y-3" role="radiogroup" aria-label="Answer options">
            {currentQuestion.options.map((optionText, idx) => {
              const isSelected = selectedIdx === idx;
              const isRightOption = idx === currentQuestion.correctIndex;

              let buttonStyle =
                'border-slate-200 bg-white text-slate-900 hover:border-blue-400 hover:bg-blue-50/40';
              let badgeStyle = 'bg-slate-100 text-slate-700';

              if (hasAnsweredCurrent) {
                if (isRightOption) {
                  buttonStyle = 'border-emerald-600 bg-emerald-50/70 text-emerald-950';
                  badgeStyle = 'bg-emerald-600 text-white';
                } else if (isSelected && !isRightOption) {
                  buttonStyle = 'border-red-600 bg-red-50/70 text-red-950';
                  badgeStyle = 'bg-red-600 text-white';
                } else {
                  buttonStyle = 'border-slate-200 bg-slate-50/50 text-slate-500';
                  badgeStyle = 'bg-slate-100 text-slate-400';
                }
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={hasAnsweredCurrent}
                  onClick={() => handleSelectOption(idx)}
                  className={`w-full flex items-center justify-between gap-4 min-h-[52px] rounded-xl border px-4 py-3 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${buttonStyle}`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-md font-mono text-xs font-bold shrink-0 ${badgeStyle}`}
                    >
                      {OPTION_LETTERS[idx]}
                    </span>
                    <span className="text-sm sm:text-base font-medium leading-snug">
                      {optionText}
                    </span>
                  </div>

                  {hasAnsweredCurrent && isRightOption && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 shrink-0">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Correct
                    </span>
                  )}
                  {hasAnsweredCurrent && isSelected && !isRightOption && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 shrink-0">
                      <XCircle className="h-4 w-4" aria-hidden="true" />
                      Your Choice
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Feedback Area After Choosing an Option */}
          {hasAnsweredCurrent && (
            <div className="mt-6 space-y-4">
              {isCurrentCorrect ? (
                <div
                  role="status"
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4"
                >
                  <div className="flex items-center gap-2.5 text-sm font-semibold text-emerald-900">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" aria-hidden="true" />
                    <span>
                      Correct! Score so far: {correctCount} / {attemptedCount} attempted.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => advanceQuestion(attempts)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap shrink-0"
                  >
                    {isLastQuestion ? 'See Results' : 'Next Question'}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <div
                  role="status"
                  className="rounded-xl border border-red-200 bg-red-50/60 p-5 sm:p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-red-200/80 pb-3.5">
                    <div className="flex items-center gap-2.5 text-sm font-semibold text-red-900">
                      <XCircle className="h-5 w-5 text-red-600 shrink-0" aria-hidden="true" />
                      <span>
                        Not quite — the correct answer is{' '}
                        <strong className="font-mono">
                          {OPTION_LETTERS[currentQuestion.correctIndex]}){' '}
                          {currentQuestion.options[currentQuestion.correctIndex]}
                        </strong>
                      </span>
                    </div>
                    <span className="font-mono text-xs font-semibold text-red-800 tabular-nums">
                      Score: {correctCount} / {attemptedCount} attempted
                    </span>
                  </div>

                  <div>
                    <div className="text-xs font-semibold text-slate-800 mb-2">
                      How to Solve It (Way to Solve)
                    </div>
                    <p className="text-sm text-slate-800 leading-relaxed mb-3">
                      {currentQuestion.explanation}
                    </p>
                    <ol className="space-y-1.5">
                      {currentQuestion.solutionSteps.map((step, sIdx) => (
                        <li
                          key={sIdx}
                          className="flex items-start gap-2.5 text-sm text-slate-800"
                        >
                          <span className="font-mono text-xs font-semibold text-blue-700 mt-0.5 tabular-nums">
                            {sIdx + 1}.
                          </span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 border-t border-red-200/80 pt-3.5">
                    <div className="flex items-start gap-2 text-xs text-slate-700 max-w-lg">
                      <Zap className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        <strong>Faster Trick:</strong> {currentQuestion.speedTip} (See Sheet Page{' '}
                        {currentQuestion.sheetPageRef})
                      </span>
                    </div>

                    <button
                      type="button"
                      autoFocus
                      onClick={() => advanceQuestion(attempts)}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
                    >
                      {isLastQuestion ? 'Finish & View Report' : 'Next Question'}
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
