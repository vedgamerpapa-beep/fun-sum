import { useState } from 'react';
import { MathSum } from '../types/math';

interface StepGuideStageProps {
  sums: MathSum[];
}

interface StrategyCard {
  id: string;
  title: string;
  example: string;
  principle: string;
  steps: string[];
}

const CORE_STRATEGIES: StrategyCard[] = [
  {
    id: 'place-value-add',
    title: 'Place-Value Splitting (Addition)',
    example: '47 + 36 = 83',
    principle: 'Break numbers into tens and ones so each part is effortless to add mentally.',
    steps: [
      'Split both numbers: (40 + 7) and (30 + 6).',
      'Add the tens together: 40 + 30 = 70.',
      'Add the ones together: 7 + 6 = 13.',
      'Combine both totals: 70 + 13 = 83.',
    ],
  },
  {
    id: 'bridge-ten-sub',
    title: 'Chunked Subtraction',
    example: '84 − 27 = 57',
    principle: 'Subtract the tens chunk first, then take away the remaining ones.',
    steps: [
      'Break 27 into 20 + 7.',
      'Subtract the tens: 84 − 20 = 64.',
      'Subtract the ones: 64 − 7 = 57.',
    ],
  },
  {
    id: 'distributive-mul',
    title: 'Distributive Split (Multiplication)',
    example: '16 × 7 = 112',
    principle: 'Multiply the tens and ones separately, then add the partial products.',
    steps: [
      'Split 16 into 10 + 6.',
      'Multiply each part by 7: (10 × 7) + (6 × 7).',
      'Compute 70 + 42 = 112.',
    ],
  },
  {
    id: 'reverse-div',
    title: 'Inverse Multiplication (Division)',
    example: '96 ÷ 8 = 12',
    principle: 'Every exact division problem is a multiplication question in reverse.',
    steps: [
      'Reframe 96 ÷ 8 as: 8 × ? = 96.',
      'Use a known anchor: 8 × 10 = 80.',
      'Remainder to reach 96 is 16, and 8 × 2 = 16.',
      'Add the factors: 10 + 2 = 12.',
    ],
  },
];

export function StepGuideStage({ sums }: StepGuideStageProps) {
  const [selectedSumIdx, setSelectedSumIdx] = useState(0);
  const activeSum = sums[selectedSumIdx] ?? sums[0];

  return (
    <section aria-label="Worked step-by-step guide" className="space-y-6">
      {/* Live Inspector from Current Generated Batch */}
      {activeSum && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Live Sum Breakdown
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Pick any sum from your current set to walk through its solution
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="guide-sum-select" className="text-xs font-medium text-slate-600">
                Inspect Sum:
              </label>
              <select
                id="guide-sum-select"
                value={selectedSumIdx}
                onChange={(e) => setSelectedSumIdx(Number(e.target.value))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
              >
                {sums.map((s, idx) => (
                  <option key={s.id} value={idx}>
                    #{idx + 1}: {s.expression}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            <div className="md:col-span-5 rounded-lg bg-slate-50 border border-slate-200 p-6 text-center">
              <div className="text-xs font-medium text-slate-500 mb-2">Equation</div>
              <div className="font-mono text-2xl sm:text-3xl font-semibold text-slate-900 tabular-nums">
                {activeSum.hasEqualsInExpression
                  ? activeSum.expression
                  : `${activeSum.expression} = ${activeSum.answer}`}
              </div>
              {activeSum.hasEqualsInExpression && (
                <div className="mt-2 font-mono text-sm font-semibold text-blue-700 tabular-nums">
                  Missing value = {activeSum.answer}
                </div>
              )}
              <div className="mt-3 text-xs text-slate-600">Hint: {activeSum.hint}</div>
            </div>

            <div className="md:col-span-7">
              <h3 className="text-sm font-semibold text-slate-800 mb-3">Worked Steps</h3>
              <ol className="space-y-2.5">
                {activeSum.steps.map((step, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-3 rounded-lg border border-slate-100 bg-slate-50/50 px-4 py-2.5 text-sm text-slate-700"
                  >
                    <span className="font-mono text-xs font-semibold text-blue-700 mt-0.5 tabular-nums">
                      {idx + 1}.
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      )}

      {/* Mental Math Reference Patterns */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="border-b border-slate-200 pb-4 mb-6">
          <h2 className="text-lg font-semibold text-slate-900">Core Arithmetic Strategies</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Four reliable mental math methods for fast, accurate calculation
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {CORE_STRATEGIES.map((strategy) => (
            <article
              key={strategy.id}
              className="rounded-lg border border-slate-200 p-5"
            >
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-base font-semibold text-slate-900">{strategy.title}</h3>
                <span className="font-mono text-sm font-semibold text-blue-700 tabular-nums whitespace-nowrap">
                  {strategy.example}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                {strategy.principle}
              </p>
              <ol className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-sm text-slate-700">
                {strategy.steps.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="font-mono text-xs text-slate-400 mt-0.5 tabular-nums">
                      {idx + 1}.
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
