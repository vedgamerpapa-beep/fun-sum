import { useState } from 'react';
import { Check, Copy, Eye, EyeOff, Printer, RefreshCw } from 'lucide-react';
import { GeneratorConfig, MathSum } from '../types/math';
import {
  applyClassDifficultyToConfig,
  CLASS_DIFFICULTY_PROFILES,
  formatOperationsLabel,
  formatWorksheetPlainText,
} from '../utils/mathGenerator';

interface WorksheetStageProps {
  sums: MathSum[];
  config: GeneratorConfig;
  onConfigChange: (next: GeneratorConfig) => void;
  onRegenerate: () => void;
}

const CLASS_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export function WorksheetStage({
  sums,
  config,
  onConfigChange,
  onRegenerate,
}: WorksheetStageProps) {
  const [customTitle, setCustomTitle] = useState<string | null>(null);
  const [columns, setColumns] = useState<1 | 2 | 3>(2);
  const [showAnswers, setShowAnswers] = useState(false);
  const [includeStudentFields, setIncludeStudentFields] = useState(true);
  const [copied, setCopied] = useState(false);

  const activeClassProfile =
    config.classLevel !== null ? CLASS_DIFFICULTY_PROFILES[config.classLevel] : null;
  const title =
    customTitle ??
    (activeClassProfile
      ? `${activeClassProfile.label} Arithmetic Worksheet`
      : 'Arithmetic Practice Sheet');

  const handleCopyText = async () => {
    const text = formatWorksheetPlainText(title, sums, showAnswers);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const gridClass =
    columns === 1
      ? 'grid-cols-1'
      : columns === 2
        ? 'grid-cols-1 sm:grid-cols-2'
        : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';

  return (
    <section aria-label="Printable math worksheet" className="space-y-4">
      {/* Toolbar (hidden on print) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label
              htmlFor="worksheet-class-select"
              className="text-xs font-semibold text-slate-700 whitespace-nowrap"
            >
              Class Difficulty:
            </label>
            <select
              id="worksheet-class-select"
              value={config.classLevel ?? ''}
              onChange={(e) => {
                const nextClass = e.target.value === '' ? null : Number(e.target.value);
                onConfigChange(applyClassDifficultyToConfig(config, nextClass));
              }}
              className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              <option value="">Custom / General</option>
              {CLASS_OPTIONS.map((num) => (
                <option key={num} value={num}>
                  Class {num} ({CLASS_DIFFICULTY_PROFILES[num].stage})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {([1, 2, 3] as const).map((col) => (
              <button
                key={col}
                type="button"
                onClick={() => setColumns(col)}
                className={`min-h-[32px] rounded-md px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  columns === col
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {col} {col === 1 ? 'Col' : 'Cols'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowAnswers((prev) => !prev)}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              showAnswers
                ? 'border-blue-600 bg-blue-50 text-blue-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {showAnswers ? (
              <>
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                Hide Answers
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                Show Answers
              </>
            )}
          </button>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap shrink-0">
            <input
              type="checkbox"
              checked={includeStudentFields}
              onChange={(e) => setIncludeStudentFields(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
            />
            Name & Date Header
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRegenerate}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Regenerate
          </button>
          <button
            type="button"
            onClick={handleCopyText}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy Text
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            Print Sheet
          </button>
        </div>
      </div>

      {/* Printable Worksheet Paper */}
      <div className="print-sheet rounded-xl border border-slate-200 bg-white p-8 sm:p-10">
        <div className="border-b border-slate-300 pb-5">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <input
              type="text"
              aria-label="Worksheet title"
              value={title}
              onChange={(e) => setCustomTitle(e.target.value)}
              className="w-full sm:w-auto flex-1 font-display text-2xl font-bold text-slate-900 bg-transparent border-b border-transparent hover:border-slate-200 focus:border-blue-600 focus:outline-none pb-0.5"
            />
            <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
              {activeClassProfile ? `${activeClassProfile.label} (${activeClassProfile.stage}) · ` : ''}
              {formatOperationsLabel(config.operations)} · {sums.length} Sums · Range{' '}
              {config.minNumber}–{config.maxNumber}
            </span>
          </div>

          {includeStudentFields && (
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-6 text-sm text-slate-700">
              <div className="flex items-end gap-2">
                <span className="font-medium shrink-0">Name:</span>
                <span className="flex-1 border-b border-slate-400 h-4" />
              </div>
              <div className="flex items-end gap-2">
                <span className="font-medium shrink-0">Date:</span>
                <span className="flex-1 border-b border-slate-400 h-4" />
              </div>
              <div className="flex items-end gap-2">
                <span className="font-medium shrink-0">Score:</span>
                <span className="flex-1 border-b border-slate-400 h-4 text-right font-mono text-xs text-slate-500">
                  / {sums.length}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Sums Grid */}
        <ol className={`mt-8 grid ${gridClass} gap-x-8 gap-y-7`}>
          {sums.map((sum, index) => {
            const useVertical = config.presentation === 'vertical' && Boolean(sum.vertical);
            return (
              <li
                key={sum.id}
                className="flex items-start gap-3 font-mono text-lg text-slate-900 tabular-nums"
              >
                <span className="w-7 text-xs font-semibold text-slate-400 pt-1 shrink-0">
                  {index + 1}.
                </span>

                {useVertical && sum.vertical ? (
                  <div className="inline-flex flex-col items-end min-w-[96px]">
                    <div className="px-2">{sum.vertical.top}</div>
                    <div className="flex items-center gap-3 border-b-2 border-slate-900 px-2 pb-1">
                      <span>{sum.vertical.operator}</span>
                      <span>{sum.vertical.bottom}</span>
                    </div>
                    <div className="mt-1.5 min-h-[28px] w-full text-right px-2 text-blue-700 font-semibold">
                      {showAnswers ? sum.answer : ''}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span>{sum.expression}</span>
                    {!sum.hasEqualsInExpression && <span>=</span>}
                    {showAnswers && !sum.hasEqualsInExpression ? (
                      <span className="font-semibold text-blue-700">{sum.answer}</span>
                    ) : !sum.hasEqualsInExpression ? (
                      <span className="inline-block w-14 border-b border-slate-400 h-5" />
                    ) : showAnswers ? (
                      <span className="text-xs font-semibold text-blue-700 ml-2">
                        (? = {sum.answer})
                      </span>
                    ) : null}
                  </div>
                )}
              </li>
            );
          })}
        </ol>

        {/* Optional Separate Answer Key Section */}
        {showAnswers && (
          <div className="print-break-before mt-10 border-t border-slate-300 pt-6">
            <h3 className="text-sm font-semibold text-slate-900 mb-4">
              Answer Key — {title}
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-y-2 gap-x-4 font-mono text-sm tabular-nums text-slate-800">
              {sums.map((sum, idx) => (
                <div key={sum.id} className="flex items-center gap-2">
                  <span className="text-slate-400 w-6">{idx + 1}.</span>
                  <span className="font-semibold">{sum.answer}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
