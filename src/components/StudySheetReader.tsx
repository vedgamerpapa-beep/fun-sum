import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Play,
  Printer,
} from 'lucide-react';
import { FIXED_BOARD, StudySheet } from '../types/curriculum';
import { calculateLessonSheetXp, readLessonProgress } from '../utils/learnerJourney';

interface StudySheetReaderProps {
  sheet: StudySheet;
  initialPage?: number;
  isGeneratingQuiz: boolean;
  isLoadingMorePages: boolean;
  quizError: string | null;
  onBackToTopics: () => void;
  onStartQuiz: () => void;
  onPageViewed?: (pageNumber: number) => void;
}

export function StudySheetReader({
  sheet,
  initialPage = 1,
  isGeneratingQuiz,
  isLoadingMorePages,
  quizError,
  onBackToTopics,
  onStartQuiz,
  onPageViewed,
}: StudySheetReaderProps) {
  const safeInitial = Math.max(1, Math.min(Math.max(1, sheet.pages.length), initialPage));
  const [currentPageIdx, setCurrentPageIdx] = useState(safeInitial - 1);
  const [printAllMode, setPrintAllMode] = useState(false);

  // Sync page when initialPage or sheet identity changes
  useEffect(() => {
    setCurrentPageIdx(
      Math.max(0, Math.min(Math.max(0, sheet.pages.length - 1), initialPage - 1))
    );
  }, [sheet.topicId, sheet.classNumber, sheet.variationSeed, initialPage, sheet.pages.length]);

  const activePage = sheet.pages[currentPageIdx] ?? sheet.pages[0];
  const activePageNumber = activePage?.pageNumber;
  const onPageViewedRef = useRef(onPageViewed);
  onPageViewedRef.current = onPageViewed;

  useEffect(() => {
    if (activePageNumber && onPageViewedRef.current) {
      onPageViewedRef.current(activePageNumber);
    }
  }, [sheet.topicId, sheet.classNumber, activePageNumber]);

  const loadedPagesCount = sheet.pages.length;
  const totalExpectedPages = isLoadingMorePages ? 10 : loadedPagesCount;
  const isLastPage = !isLoadingMorePages && currentPageIdx >= loadedPagesCount - 1;
  const trackedLesson = readLessonProgress().find(
    (item) => item.classNumber === sheet.classNumber && item.topicId === sheet.topicId
  );
  const pagesViewedCount = Math.max(
    1,
    trackedLesson?.pagesRead.length ?? (activePageNumber ?? 1)
  );
  const sheetXpInfo = calculateLessonSheetXp(sheet.classNumber, pagesViewedCount);

  const handlePrintSheet = () => {
    setPrintAllMode(true);
    window.setTimeout(() => {
      window.print();
      window.setTimeout(() => setPrintAllMode(false), 400);
    }, 60);
  };

  if (!activePage) {
    return null;
  }

  return (
    <section aria-label="10-page core topic study sheet" className="space-y-6">
      {/* Top Reader Toolbar */}
      <div className="no-print rounded-xl border border-slate-200 bg-white px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
              <button
                type="button"
                onClick={onBackToTopics}
                className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Back to Topics
              </button>
              <span aria-hidden="true">·</span>
              <span>{sheet.className}</span>
              <span aria-hidden="true">·</span>
              <span>{FIXED_BOARD}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {isLoadingMorePages
                  ? `Loading pages (${loadedPagesCount}/10 ready)`
                  : `${loadedPagesCount}-Page Gemini AI Study Sheet`}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                +{sheetXpInfo.xpEarned} XP ({pagesViewedCount}/10 pages)
              </span>
            </div>
            <h2 className="mt-1 text-xl font-bold text-slate-900 text-balance">
              {sheet.topicTitle}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handlePrintSheet}
              disabled={isLoadingMorePages}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Print {totalExpectedPages} Pages
            </button>

            <button
              type="button"
              onClick={onStartQuiz}
              disabled={isGeneratingQuiz || isLoadingMorePages}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-400 whitespace-nowrap shrink-0"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              {isGeneratingQuiz
                ? 'Preparing Test...'
                : isLoadingMorePages
                  ? 'Finishing Pages...'
                  : 'Start 10-Marker Test'}
            </button>
          </div>
        </div>

        {sheet.summaryOverview && (
          <div className="mt-3.5 border-t border-slate-100 pt-3">
            <p className="text-xs text-slate-600 max-w-3xl leading-relaxed">
              {sheet.summaryOverview}
            </p>
          </div>
        )}

        {quizError && (
          <div
            role="alert"
            className="mt-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800"
          >
            {quizError}
          </div>
        )}
      </div>

      {/* Main Two-Column Reader: Page Index + Active Sheet Page */}
      <div className="no-print grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Page Index Sidebar */}
        <aside
          aria-label="Study sheet pages"
          className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-4"
        >
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
              <BookOpen className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
              Sheet Index
            </span>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              Page {activePage.pageNumber}/{totalExpectedPages}
            </span>
          </div>

          <ol className="space-y-1">
            {sheet.pages.map((page, idx) => {
              const isCurrent = idx === currentPageIdx;
              return (
                <li key={page.pageNumber}>
                  <button
                    type="button"
                    onClick={() => setCurrentPageIdx(idx)}
                    className={`w-full flex items-start gap-2.5 rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                      isCurrent
                        ? 'bg-blue-50 text-blue-900 font-semibold'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`font-mono tabular-nums shrink-0 mt-0.5 ${
                        isCurrent ? 'text-blue-700 font-semibold' : 'text-slate-400'
                      }`}
                    >
                      {String(page.pageNumber).padStart(2, '0')}.
                    </span>
                    <span className="min-w-0 leading-snug">{page.title}</span>
                  </button>
                </li>
              );
            })}
          </ol>

          {isLoadingMorePages && (
            <div className="mt-3 border-t border-slate-100 pt-3 px-2 text-xs text-blue-700 font-medium tabular-nums">
              Writing remaining pages ({loadedPagesCount}/10 ready)...
            </div>
          )}
        </aside>

        {/* Active Study Page Content */}
        <article className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="border-b border-slate-200 pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>
                Page {activePage.pageNumber} of {totalExpectedPages} · {activePage.sectionTag}
              </span>
              <span className="font-mono tabular-nums text-slate-600">
                {sheet.topicTitle}
              </span>
            </div>
            <h3 className="mt-2 text-2xl font-bold text-slate-900 text-balance">
              {activePage.title}
            </h3>
            <p className="mt-1.5 text-sm font-medium text-blue-800">
              Goal: {activePage.learningObjective}
            </p>
          </div>

          {/* Core Explanation */}
          <div className="mt-6 space-y-3">
            <h4 className="text-xs font-semibold text-slate-500">Core Explanation</h4>
            <div className="text-[15px] leading-relaxed text-slate-800 whitespace-pre-line">
              {activePage.explanation}
            </div>
          </div>

          {/* Key Rules / Formulas */}
          {activePage.keyFormulasOrRules.length > 0 && (
            <div className="mt-7 rounded-lg border border-slate-200 bg-slate-50/70 p-5">
              <h4 className="text-xs font-semibold text-slate-700 mb-3">
                Key Rules & Formulas
              </h4>
              <ul className="space-y-2">
                {activePage.keyFormulasOrRules.map((rule, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2.5 text-sm text-slate-800"
                  >
                    <span className="font-mono text-xs font-semibold text-blue-700 mt-0.5 tabular-nums">
                      {i + 1}.
                    </span>
                    <span className="font-medium">{rule}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Worked Example */}
          <div className="mt-7 rounded-lg border border-slate-200 p-5">
            <div className="text-xs font-semibold text-slate-500 mb-1.5">
              Worked Example
            </div>
            <div className="text-base font-semibold text-slate-900">
              {activePage.workedExample.problem}
            </div>
            <ol className="mt-3 space-y-2 border-t border-slate-100 pt-3">
              {activePage.workedExample.steps.map((step, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700">
                  <span className="font-mono text-xs font-semibold text-slate-500 mt-0.5 tabular-nums">
                    Step {idx + 1}:
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
            <div className="mt-3 pt-3 border-t border-slate-100 text-sm font-semibold text-emerald-800">
              Answer: <span className="font-mono">{activePage.workedExample.finalAnswer}</span>
            </div>
          </div>

          {/* Speed Tip & Quiz Prep Note */}
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-4">
              <div className="text-xs font-semibold text-slate-700">Speed-Solving Tip</div>
              <p className="mt-1 text-sm text-slate-700 leading-relaxed">
                {activePage.speedTip}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-4">
              <div className="text-xs font-semibold text-slate-700">Quiz Checkpoint</div>
              <p className="mt-1 text-sm text-slate-700 leading-relaxed">
                {activePage.quickCheckNote}
              </p>
            </div>
          </div>

          {quizError && isLastPage && (
            <div
              role="alert"
              className="mt-6 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800"
            >
              {quizError}
            </div>
          )}

          {/* Bottom Page Navigation */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-5">
            <button
              type="button"
              onClick={() => setCurrentPageIdx((p) => Math.max(0, p - 1))}
              disabled={currentPageIdx === 0}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              Previous Page
            </button>

            <span className="font-mono text-xs font-medium text-slate-500 tabular-nums">
              Page {activePage.pageNumber} of {totalExpectedPages}
            </span>

            {!isLastPage ? (
              <button
                type="button"
                onClick={() => setCurrentPageIdx((p) => Math.min(loadedPagesCount - 1, p + 1))}
                disabled={currentPageIdx >= loadedPagesCount - 1}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {currentPageIdx >= loadedPagesCount - 1 && isLoadingMorePages
                  ? 'Loading Remaining Pages...'
                  : 'Next Page'}
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onStartQuiz}
                disabled={isGeneratingQuiz}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-400 whitespace-nowrap shrink-0"
              >
                {isGeneratingQuiz
                  ? 'Building Test...'
                  : 'Take 10-Marker Test'}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </article>
      </div>

      {/* Print-Only Full 10-Page Sheet View */}
      <div className={printAllMode ? 'print-only space-y-8' : 'hidden print-only space-y-8'}>
        <div className="border-b border-slate-400 pb-4">
          <h1 className="text-2xl font-bold text-black">{sheet.topicTitle}</h1>
          <p className="text-xs text-slate-700 mt-1">
            {sheet.className} · {FIXED_BOARD} · {loadedPagesCount}-Page Study Sheet · {sheet.generatedDate}
          </p>
        </div>
        {sheet.pages.map((page, idx) => (
          <div
            key={page.pageNumber}
            className={idx > 0 ? 'print-break-before border-b border-slate-200 pb-6' : 'border-b border-slate-200 pb-6'}
          >
            <div className="text-xs text-slate-600">
              Page {page.pageNumber} of {loadedPagesCount} · {page.sectionTag}
            </div>
            <h2 className="mt-1 text-xl font-bold text-black">{page.title}</h2>
            <p className="mt-1 text-sm font-medium text-slate-800">
              Goal: {page.learningObjective}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-black whitespace-pre-line">
              {page.explanation}
            </p>
            <div className="mt-3">
              <strong className="text-xs text-black">Key Rules:</strong>
              <ul className="list-disc pl-5 text-sm text-black mt-1">
                {page.keyFormulasOrRules.map((r, rIdx) => (
                  <li key={rIdx}>{r}</li>
                ))}
              </ul>
            </div>
            <div className="mt-3 border border-slate-300 p-3 text-sm text-black">
              <div>
                <strong>Example:</strong> {page.workedExample.problem}
              </div>
              <ol className="list-decimal pl-5 mt-1">
                {page.workedExample.steps.map((s, sIdx) => (
                  <li key={sIdx}>{s}</li>
                ))}
              </ol>
              <div className="mt-1 font-semibold">
                Answer: {page.workedExample.finalAnswer}
              </div>
            </div>
            <div className="mt-2 text-xs text-slate-700">
              <strong>Speed Tip:</strong> {page.speedTip}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
