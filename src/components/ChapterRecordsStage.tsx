import { Fragment, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  BASELINE_TOPICS_BY_CLASS,
  CLASS_PROFILES,
} from '../data/classCurriculum';
import {
  ChapterTestRecord,
  CurriculumBoard,
  FIXED_BOARD,
} from '../types/curriculum';
import {
  clearChapterRecords,
  readChapterRecords,
  readStudiedSheets,
  StudiedSheetMeta,
} from '../utils/chapterRecords';
import { calculateChapterTestXp } from '../utils/learnerJourney';

interface ChapterRecordsStageProps {
  refreshTrigger: number;
  onOpenClassChapter: (
    classNumber: number,
    board: CurriculumBoard,
    topicId?: string,
    topicTitle?: string
  ) => void;
  onGoToClassStudy: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

function getMarksTier(marksOutOfTen: number): {
  label: string;
  textClass: string;
} {
  if (marksOutOfTen >= 8) {
    return { label: 'Mastered', textClass: 'text-emerald-700' };
  }
  if (marksOutOfTen >= 6) {
    return { label: 'Proficient', textClass: 'text-blue-700' };
  }
  return { label: 'Needs Review', textClass: 'text-amber-700' };
}

function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function ChapterRecordsStage({
  refreshTrigger,
  onOpenClassChapter,
  onGoToClassStudy,
}: ChapterRecordsStageProps) {
  const [records, setRecords] = useState<ChapterTestRecord[]>(() => readChapterRecords());
  const [studiedSheets, setStudiedSheets] = useState<StudiedSheetMeta[]>(() =>
    readStudiedSheets()
  );
  const [selectedClassFilter, setSelectedClassFilter] = useState<number | 'all'>('all');
  const [trackerClassNum, setTrackerClassNum] = useState<number>(() => {
    if (records.length > 0) return records[0].classNumber;
    if (studiedSheets.length > 0) return studiedSheets[0].classNumber;
    return 6;
  });
  const [onlyTenMarker, setOnlyTenMarker] = useState<boolean>(false);
  const [expandedId, setExpandedId] = useState<string | null>(() =>
    records.length > 0 ? records[0].id : null
  );
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (refreshTrigger === 0) return;
    const nextRecords = readChapterRecords();
    const nextSheets = readStudiedSheets();
    setRecords(nextRecords);
    setStudiedSheets(nextSheets);
    if (nextRecords.length > 0) {
      setTrackerClassNum(nextRecords[0].classNumber);
    }
  }, [refreshTrigger]);

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      if (selectedClassFilter !== 'all' && r.classNumber !== selectedClassFilter) {
        return false;
      }
      if (onlyTenMarker && !r.isTenMarkerTest) {
        return false;
      }
      return true;
    });
  }, [records, selectedClassFilter, onlyTenMarker]);

  const summaryStats = useMemo(() => {
    const uniqueChapterKeys = new Set(
      filteredRecords.map((r) => `c${r.classNumber}:${r.topicId}`)
    );
    const totalTests = filteredRecords.length;
    const avgMarksOutOfTen =
      totalTests > 0
        ? Number(
            (
              filteredRecords.reduce((acc, r) => acc + r.marksOutOfTen, 0) / totalTests
            ).toFixed(1)
          )
        : 0;
    const avgPrecision =
      totalTests > 0
        ? Math.round(
            filteredRecords.reduce((acc, r) => acc + r.precisionPercent, 0) / totalTests
          )
        : 0;
    const avgPace =
      totalTests > 0
        ? Number(
            (
              filteredRecords.reduce((acc, r) => acc + r.avgTimeSeconds, 0) / totalTests
            ).toFixed(1)
          )
        : 0;

    let bestRecord: ChapterTestRecord | null = null;
    for (const r of filteredRecords) {
      if (!bestRecord || r.marksOutOfTen > bestRecord.marksOutOfTen) {
        bestRecord = r;
      }
    }

    return {
      uniqueChaptersDone: uniqueChapterKeys.size,
      totalTests,
      avgMarksOutOfTen,
      avgPrecision,
      avgPace,
      bestRecord,
    };
  }, [filteredRecords]);

  // Class-level 6-chapter completion tracker
  const trackerProfile =
    CLASS_PROFILES.find((c) => c.classNumber === trackerClassNum) ?? CLASS_PROFILES[5];

  const trackerChapters = useMemo(() => {
    const baseline = BASELINE_TOPICS_BY_CLASS[trackerClassNum] ?? [];
    const seenIds = new Set(baseline.map((t) => t.id));
    const extras: { id: string; title: string; subtitle: string; board: CurriculumBoard }[] = [];

    // Include any daily-synced custom topic IDs that have records or sheets for this class
    for (const r of records) {
      if (r.classNumber === trackerClassNum && !seenIds.has(r.topicId)) {
        seenIds.add(r.topicId);
        extras.push({
          id: r.topicId,
          title: r.topicTitle,
          subtitle: 'Synced chapter topic',
          board: r.board,
        });
      }
    }
    for (const s of studiedSheets) {
      if (s.classNumber === trackerClassNum && !seenIds.has(s.topicId)) {
        seenIds.add(s.topicId);
        extras.push({
          id: s.topicId,
          title: s.topicTitle,
          subtitle: 'Studied 10-page sheet',
          board: s.board,
        });
      }
    }

    const combined = [
      ...baseline.map((t) => ({
        id: t.id,
        title: t.title,
        subtitle: t.subtitle,
        board: FIXED_BOARD,
      })),
      ...extras,
    ];

    return combined.map((chapter) => {
      const chapterTests = records.filter(
        (r) =>
          r.classNumber === trackerClassNum &&
          (r.topicId === chapter.id ||
            r.topicTitle.toLowerCase() === chapter.title.toLowerCase())
      );
      const sheetMeta = studiedSheets.find(
        (s) =>
          s.classNumber === trackerClassNum &&
          (s.topicId === chapter.id ||
            s.topicTitle.toLowerCase() === chapter.title.toLowerCase())
      );
      const latestTest = chapterTests[0] ?? null;
      const bestTest = chapterTests.reduce<ChapterTestRecord | null>(
        (best, cur) => (!best || cur.marksOutOfTen > best.marksOutOfTen ? cur : best),
        null
      );

      return {
        ...chapter,
        board: latestTest?.board ?? sheetMeta?.board ?? chapter.board,
        testsCount: chapterTests.length,
        latestTest,
        bestTest,
        hasStudiedSheet: Boolean(sheetMeta) || chapterTests.length > 0,
      };
    });
  }, [trackerClassNum, records, studiedSheets]);

  const trackerCompletedCount = trackerChapters.filter((c) => c.testsCount > 0).length;

  const handleClearAll = () => {
    clearChapterRecords();
    setRecords([]);
    setExpandedId(null);
    setConfirmClear(false);
  };

  return (
    <section
      aria-label="Chapter progress and 10-marker test records"
      className="space-y-6"
    >
      {/* Top Overview KPI Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Chapters Done &amp; 10-Marker Test Records
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Track every chapter you have studied across Classes 1–12 and review the marks
              obtained in the 10-marker test at the end of each 10-page sheet.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <label htmlFor="records-class-filter" className="text-xs font-semibold text-slate-700">
              Filter Class:
            </label>
            <select
              id="records-class-filter"
              value={selectedClassFilter === 'all' ? 'all' : String(selectedClassFilter)}
              onChange={(e) => {
                const val = e.target.value;
                if (val === 'all') {
                  setSelectedClassFilter('all');
                } else {
                  const num = Number(val);
                  setSelectedClassFilter(num);
                  setTrackerClassNum(num);
                }
              }}
              className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              <option value="all">All Classes (1–12)</option>
              {CLASS_PROFILES.map((cls) => (
                <option key={cls.classNumber} value={cls.classNumber}>
                  {cls.name} ({cls.stage})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onGoToClassStudy}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              Open Class Study
            </button>
          </div>
        </div>

        {/* 4-Column Quantitative Overview Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 pt-5">
          <div>
            <div className="text-xs font-medium text-slate-500">Chapters Tested</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {summaryStats.uniqueChaptersDone}
            </div>
            <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
              {summaryStats.totalTests} {summaryStats.totalTests === 1 ? 'test' : 'tests'} recorded ·{' '}
              {studiedSheets.length} {studiedSheets.length === 1 ? 'sheet' : 'sheets'} saved
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-slate-500">Avg 10-Marker Score</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {summaryStats.totalTests > 0 ? `${summaryStats.avgMarksOutOfTen} / 10` : '— / 10'}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              Scaled to 10-mark end-of-chapter tests
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-slate-500">Highest Chapter Marks</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {summaryStats.bestRecord
                ? `${summaryStats.bestRecord.marksObtained}/${summaryStats.bestRecord.totalMarks}`
                : '—'}
            </div>
            <div className="mt-0.5 text-xs text-slate-500 truncate">
              {summaryStats.bestRecord
                ? `${summaryStats.bestRecord.className} · ${summaryStats.bestRecord.topicTitle}`
                : 'Complete a chapter test to log'}
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-slate-500">Avg Precision &amp; Pace</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {summaryStats.totalTests > 0 ? `${summaryStats.avgPrecision}%` : '—'}
            </div>
            <div className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
              {summaryStats.totalTests > 0 ? `${summaryStats.avgPace}s per question` : 'No attempts yet'}
            </div>
          </div>
        </div>
      </div>

      {/* Class Chapter Checklist (6 Chapters per Grade) */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              {trackerProfile.name} Chapter Progress ({trackerCompletedCount}/{trackerChapters.length} tested)
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {trackerProfile.stage} · {trackerProfile.thinkingCapability}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {CLASS_PROFILES.map((cls) => {
              const isSelected = cls.classNumber === trackerClassNum;
              const classDoneCount = records.filter(
                (r) => r.classNumber === cls.classNumber
              ).length;
              return (
                <button
                  key={cls.classNumber}
                  type="button"
                  onClick={() => setTrackerClassNum(cls.classNumber)}
                  title={`${cls.name}: ${classDoneCount} test(s) completed`}
                  className={`min-h-[30px] rounded-md px-2.5 text-xs font-mono font-semibold tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-white text-slate-900 shadow-xs'
                      : classDoneCount > 0
                        ? 'text-blue-700 hover:text-slate-900'
                        : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  C{cls.classNumber}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {trackerChapters.map((chapter) => {
            const best = chapter.bestTest;
            const tier = best ? getMarksTier(best.marksOutOfTen) : null;

            return (
              <article
                key={chapter.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 p-4 hover:border-slate-300 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
                    <span>
                      {best ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Test Done
                        </span>
                      ) : chapter.hasStudiedSheet ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-blue-700">
                          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                          Sheet Studied
                        </span>
                      ) : (
                        <span>Not Started</span>
                      )}
                    </span>
                    <span className="font-mono tabular-nums">
                      {chapter.testsCount} {chapter.testsCount === 1 ? 'attempt' : 'attempts'}
                    </span>
                  </div>

                  <h4 className="mt-1.5 text-sm font-bold text-slate-900 leading-snug">
                    {chapter.title}
                  </h4>
                  <p className="mt-1 text-xs text-slate-600 line-clamp-2">
                    {chapter.subtitle}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="text-xs">
                    {best && tier ? (
                      <div className="font-mono font-semibold text-slate-900 tabular-nums">
                        Best: {best.marksObtained}/{best.totalMarks}{' '}
                        <span className={`font-sans font-semibold ${tier.textClass}`}>
                          · {tier.label}
                        </span>{' '}
                        <span className="text-emerald-700">
                          (+{calculateChapterTestXp(best.classNumber, best.marksObtained, best.totalMarks).xpEarned} XP)
                        </span>
                      </div>
                    ) : (
                      <span className="font-mono text-slate-400 tabular-nums">
                        Marks: — / 10
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onOpenClassChapter(
                        trackerClassNum,
                        chapter.board,
                        chapter.id,
                        chapter.title
                      )
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
                  >
                    {best
                      ? 'Practice Again'
                      : chapter.hasStudiedSheet
                        ? 'Open Sheet & Test'
                        : 'Stream AI Sheet'}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Past Records Table of End-of-Chapter Tests */}
      {filteredRecords.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <Award className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
          <h3 className="mt-3 text-lg font-semibold text-slate-900">
            {records.length === 0
              ? 'No Completed Chapter Tests Yet'
              : 'No Matching Chapter Records'}
          </h3>
          <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
            {records.length === 0
              ? 'Open any chapter in Class Study, read its 10-page study sheet, and finish the 10-marker test at the end to record your marks here.'
              : 'No chapter tests match the selected class or 10-marker filter right now.'}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            {records.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSelectedClassFilter('all');
                  setOnlyTenMarker(false);
                }}
                className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                Show All Records
              </button>
            )}
            <button
              type="button"
              onClick={onGoToClassStudy}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
            >
              Go to Class Study
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
            <div>
              <h3 className="text-lg font-semibold text-slate-900">
                Past End-of-Chapter Test Marks ({filteredRecords.length})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Marks obtained in each completed chapter quiz, with expandable question-by-question review.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setOnlyTenMarker(false)}
                  className={`min-h-[30px] rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    !onlyTenMarker
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All Tests
                </button>
                <button
                  type="button"
                  onClick={() => setOnlyTenMarker(true)}
                  className={`min-h-[30px] rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    onlyTenMarker
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  10-Marker Only
                </button>
              </div>

              {!confirmClear ? (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear Records
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleClearAll}
                    className="inline-flex min-h-[36px] items-center rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 whitespace-nowrap shrink-0"
                  >
                    Confirm Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="inline-flex min-h-[36px] items-center rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-5 py-3">Completed</th>
                  <th className="px-5 py-3">Class</th>
                  <th className="px-5 py-3">Chapter Done</th>
                  <th className="px-5 py-3">Test Format</th>
                  <th className="px-5 py-3 text-right">Marks Obtained</th>
                  <th className="px-5 py-3 text-right">Out of 10</th>
                  <th className="px-5 py-3 text-right">XP Gained</th>
                  <th className="px-5 py-3 text-right">Avg Pace</th>
                  <th className="px-5 py-3">Focus Topic</th>
                  <th className="px-5 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredRecords.map((record) => {
                  const isExpanded = expandedId === record.id;
                  const tier = getMarksTier(record.marksOutOfTen);
                  const xpEarned = calculateChapterTestXp(
                    record.classNumber,
                    record.marksObtained,
                    record.totalMarks
                  ).xpEarned;

                  return (
                    <Fragment key={record.id}>
                      <tr className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {record.completedAtLabel}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-700 whitespace-nowrap">
                          <span className="font-semibold text-slate-900">{record.className}</span>
                          <span className="text-slate-400"> · </span>
                          <span>{FIXED_BOARD}</span>
                        </td>
                        <td className="px-5 py-3.5 font-medium text-slate-900 max-w-[260px]">
                          <div className="truncate">{record.topicTitle}</div>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                          {record.isTenMarkerTest
                            ? '10-Marker Test'
                            : `${record.totalMarks}-Question Test`}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {record.marksObtained} / {record.totalMarks}
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <span className="font-mono font-semibold text-slate-900 tabular-nums">
                            {record.marksOutOfTen}/10
                          </span>{' '}
                          <span className={`text-xs font-semibold ${tier.textClass}`}>
                            · {tier.label}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                          +{xpEarned} XP
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {record.avgTimeSeconds}s / q
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-600 max-w-[180px] truncate">
                          {record.focusSubtopic}
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedId(isExpanded ? null : record.id)
                            }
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
                        <tr className="bg-slate-50/70">
                          <td colSpan={10} className="px-6 py-5">
                            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
                              <div className="space-y-1 max-w-2xl">
                                <div className="text-xs font-medium text-slate-500">
                                  {record.className} · {FIXED_BOARD} · {record.topicTitle} · Total
                                  Time{' '}
                                  <span className="font-mono tabular-nums">
                                    {formatDuration(record.totalTimeMs)}
                                  </span>{' '}
                                  · Precision{' '}
                                  <span className="font-mono tabular-nums">
                                    {record.precisionPercent}%
                                  </span>
                                </div>
                                {record.overallFeedback && (
                                  <p className="text-xs text-slate-700 leading-relaxed">
                                    {record.overallFeedback}
                                  </p>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={() =>
                                  onOpenClassChapter(
                                    record.classNumber,
                                    record.board,
                                    record.topicId,
                                    record.topicTitle
                                  )
                                }
                                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
                              >
                                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                                Open Chapter in Class Study
                              </button>
                            </div>

                            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                              {record.attempts.map((a) => (
                                <div
                                  key={a.questionId}
                                  className="rounded-lg border border-slate-200 bg-white p-3.5 text-xs space-y-1.5"
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <span className="font-medium text-slate-500">
                                      Q{a.questionNumber} · {a.subtopic} ·{' '}
                                      <span className="font-mono tabular-nums">
                                        {(a.timeMs / 1000).toFixed(1)}s
                                      </span>
                                    </span>
                                    {a.isCorrect ? (
                                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 shrink-0">
                                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                        +1 ({OPTION_LETTERS[a.correctIndex]})
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 font-semibold text-red-700 shrink-0">
                                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                        0 (Chose {OPTION_LETTERS[a.selectedIndex]} · Ans{' '}
                                        {OPTION_LETTERS[a.correctIndex]})
                                      </span>
                                    )}
                                  </div>
                                  <div className="font-medium text-slate-900">{a.prompt}</div>
                                  {!a.isCorrect && a.explanation && (
                                    <div className="pt-1 border-t border-slate-100 text-slate-600">
                                      <strong className="text-slate-800">Solution:</strong>{' '}
                                      {a.explanation}
                                    </div>
                                  )}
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
        </div>
      )}
    </section>
  );
}
