import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
} from 'lucide-react';
import {
  BASELINE_TOPICS_BY_CLASS,
  CLASS_PROFILES,
} from '../data/classCurriculum';
import {
  ChapterTestRecord,
  ClassProfile,
  CurriculumBoard,
  CurriculumTopic,
  FIXED_BOARD,
  McqAttempt,
  McqQuestion,
  StudyPage,
  StudySheet,
  TestCoachingReport,
} from '../types/curriculum';
import { SessionSummary } from '../types/math';
import {
  computeWeakestSubtopic,
  saveChapterRecord,
  updateChapterRecordCoaching,
} from '../utils/chapterRecords';
import { apiFetch, resolveApiBase } from '../utils/api';
import { recordLessonPageRead } from '../utils/learnerJourney';
import { safeGetItem, safeSetItem } from '../utils/safeStorage';
import { StudySheetReader } from './StudySheetReader';
import { TestSummaryStage } from './TestSummaryStage';
import { TopicQuizStage } from './TopicQuizStage';

export interface ClassChapterTarget {
  classNumber: number;
  board: CurriculumBoard;
  topicId?: string;
  topicTitle?: string;
  nonce: number;
}

interface ClassStudyStageProps {
  onRecordSession: (summary: SessionSummary) => void;
  initialSelection?: ClassChapterTarget | null;
  onNavigateToRecords?: () => void;
  onRecordsUpdated?: () => void;
}

type StudyPhase = 'browse' | 'sheet' | 'quiz' | 'summary';

const FIXED_QUESTION_LIMIT = 10;
const SHEET_CACHE_PREFIX = 'sumcraft_study_sheet_v2_';

export function ClassStudyStage({
  onRecordSession,
  initialSelection,
  onNavigateToRecords,
  onRecordsUpdated,
}: ClassStudyStageProps) {
  const [selectedClassNum, setSelectedClassNum] = useState<number>(6);
  const board: CurriculumBoard = FIXED_BOARD;
  const [phase, setPhase] = useState<StudyPhase>('browse');
  const activeRecordIdRef = useRef<string | null>(null);

  // Pre-resolve API base in the background without blocking interactions
  useEffect(() => {
    void resolveApiBase();
  }, []);

  // Active topic & 10-page study sheet state
  const [activeTopic, setActiveTopic] = useState<CurriculumTopic | null>(null);
  const [studySheet, setStudySheet] = useState<StudySheet | null>(null);
  const [sheetInitialPage, setSheetInitialPage] = useState<number>(1);
  const [isGeneratingSheet, setIsGeneratingSheet] = useState(false);
  const [isLoadingMorePages, setIsLoadingMorePages] = useState(false);
  const [sheetProgressText, setSheetProgressText] = useState<string>('');
  const [sheetError, setSheetError] = useState<string | null>(null);
  const sheetAbortRef = useRef<AbortController | null>(null);
  const quizAbortRef = useRef<AbortController | null>(null);

  // Abort any active network requests if the user leaves Class Study
  useEffect(() => {
    return () => {
      sheetAbortRef.current?.abort();
      quizAbortRef.current?.abort();
    };
  }, []);

  // Quiz state
  const [questions, setQuestions] = useState<McqQuestion[]>([]);
  const [isGeneratingQuiz, setIsGeneratingQuiz] = useState(false);
  const [quizError, setQuizError] = useState<string | null>(null);

  // Summary & coaching state
  const [attempts, setAttempts] = useState<McqAttempt[]>([]);
  const [totalTimeMs, setTotalTimeMs] = useState<number>(0);
  const [coaching, setCoaching] = useState<TestCoachingReport | null>(null);
  const [isLoadingCoaching, setIsLoadingCoaching] = useState(false);
  const [coachingError, setCoachingError] = useState<string | null>(null);

  const selectedClass = useMemo(
    () => CLASS_PROFILES.find((c) => c.classNumber === selectedClassNum) ?? CLASS_PROFILES[5],
    [selectedClassNum]
  );

  const displayedTopics: CurriculumTopic[] = useMemo(
    () => BASELINE_TOPICS_BY_CLASS[selectedClassNum] ?? [],
    [selectedClassNum]
  );

  // Memoize cached sheet existence per class
  const cachedTopicIds = useMemo(() => {
    void phase;
    const cached = new Set<string>();
    for (const topic of displayedTopics) {
      const cacheKey = `${SHEET_CACHE_PREFIX}${board}_c${selectedClassNum}_${topic.id}`;
      const legacyKey = `${SHEET_CACHE_PREFIX}NCERT / CBSE_c${selectedClassNum}_${topic.id}`;
      if (safeGetItem(cacheKey) ?? safeGetItem(legacyKey)) {
        cached.add(topic.id);
      }
    }
    return cached;
  }, [displayedTopics, selectedClassNum, board, phase]);

  // Apply external jump target from Chapter Records
  useEffect(() => {
    if (!initialSelection) return;
    const targetClass =
      CLASS_PROFILES.find((c) => c.classNumber === initialSelection.classNumber) ??
      CLASS_PROFILES[5];
    const targetBoard: CurriculumBoard = FIXED_BOARD;

    setSelectedClassNum(targetClass.classNumber);
    setPhase('browse');
    setSheetError(null);
    setQuizError(null);

    if (initialSelection.topicId) {
      const targetTopics = BASELINE_TOPICS_BY_CLASS[targetClass.classNumber] ?? [];
      const matched = targetTopics.find((t) => t.id === initialSelection.topicId);
      const cacheKey = `${SHEET_CACHE_PREFIX}${targetBoard}_c${targetClass.classNumber}_${initialSelection.topicId}`;
      const legacyCacheKey = `${SHEET_CACHE_PREFIX}NCERT / CBSE_c${targetClass.classNumber}_${initialSelection.topicId}`;
      try {
        const cached = safeGetItem(cacheKey) ?? safeGetItem(legacyCacheKey);
        if (cached) {
          const parsed = JSON.parse(cached) as StudySheet;
          if (parsed.pages?.length >= 5) {
            const fallbackTopic: CurriculumTopic = matched ?? {
              id: initialSelection.topicId,
              title: parsed.topicTitle,
              subtitle: parsed.summaryOverview || 'Core chapter topic',
              thinkingFocus: targetClass.thinkingCapability,
              coreSubtopics: [],
              bookUpdateNote: '',
              isUpdatedToday: true,
              difficultyBand: targetClass.stage,
              recommendedQuestionLimit: FIXED_QUESTION_LIMIT,
            };
            setActiveTopic(fallbackTopic);
            setStudySheet(parsed);
            setSheetInitialPage(1);
            setIsLoadingMorePages(false);
            setPhase('sheet');
            return;
          }
        }
      } catch {
        // ignore storage errors
      }

      const targetTopic: CurriculumTopic | undefined =
        matched ??
        (initialSelection.topicTitle
          ? {
              id: initialSelection.topicId,
              title: initialSelection.topicTitle,
              subtitle: `Core concepts and 10-marker practice for ${initialSelection.topicTitle}`,
              thinkingFocus: targetClass.thinkingCapability,
              coreSubtopics: [initialSelection.topicTitle],
              bookUpdateNote: `Aligned with ${targetBoard} ${targetClass.name} syllabus.`,
              isUpdatedToday: false,
              difficultyBand: targetClass.stage,
              recommendedQuestionLimit: FIXED_QUESTION_LIMIT,
            }
          : undefined);

      if (targetTopic) {
        void handleOpenTopicSheet(targetTopic, {
          classProfile: targetClass,
          board: targetBoard,
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSelection]);

  const streamGenerateSheet = async (
    topic: CurriculumTopic,
    targetOverride?: {
      classProfile: ClassProfile;
      board: CurriculumBoard;
    }
  ): Promise<StudySheet> => {
    const activeClass = targetOverride?.classProfile ?? selectedClass;
    const activeBoard = targetOverride?.board ?? board;
    const variationSeed = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    setSheetProgressText('Connecting to Gemini AI stream (Pages 1–3)...');

    sheetAbortRef.current?.abort();
    const controller = new AbortController();
    sheetAbortRef.current = controller;

    const res = await apiFetch('/api/curriculum/sheet-stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        classNumber: activeClass.classNumber,
        className: activeClass.name,
        thinkingCapability: activeClass.thinkingCapability,
        questionFramingStyle: activeClass.questionFramingStyle,
        board: activeBoard,
        topicId: topic.id,
        topicTitle: topic.title,
        topicSubtitle: topic.subtitle,
        thinkingFocus: topic.thinkingFocus,
        bookUpdateNote: topic.bookUpdateNote,
        coreSubtopics: topic.coreSubtopics,
        variationSeed,
        provider: 'gemini',
      }),
    });

    if (!res.ok || !res.body) {
      const errBody = await res
        .json()
        .catch(() => ({ error: 'Failed to connect to Gemini AI study sheet stream.' }));
      throw new Error(errBody.error || 'Failed to generate Gemini AI study sheet.');
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let accumulatedSheet: StudySheet | null = null;
    let streamError: string | null = null;

    const processEventBlock = (block: string) => {
      const lines = block.split('\n');
      let eventName = 'message';
      const dataLines: string[] = [];
      for (const line of lines) {
        if (line.startsWith(':')) {
          continue; // SSE keepalive comment
        }
        if (line.startsWith('event:')) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          dataLines.push(line.slice(5).trim());
        }
      }
      if (dataLines.length === 0) return;
      const payload = JSON.parse(dataLines.join('\n')) as Record<string, unknown>;

      if (eventName === 'status') {
        if (typeof payload.message === 'string') {
          setSheetProgressText(payload.message);
        }
        return;
      }

      if (eventName === 'error') {
        streamError = String(payload.error || 'Error generating study sheet.');
        return;
      }

      if (eventName === 'batch1') {
        accumulatedSheet = payload as unknown as StudySheet;
        setStudySheet(accumulatedSheet);
        setIsGeneratingSheet(false);
        setIsLoadingMorePages(true);
        setPhase('sheet');
        return;
      }

      if (eventName === 'batch2') {
        const morePages = (payload.pages || []) as StudyPage[];
        if (accumulatedSheet) {
          const pageMap = new Map<number, StudyPage>();
          for (const p of accumulatedSheet.pages) {
            pageMap.set(p.pageNumber, p);
          }
          for (const p of morePages) {
            pageMap.set(p.pageNumber, p);
          }
          const merged: StudySheet = {
            ...accumulatedSheet,
            pages: Array.from(pageMap.values()).sort(
              (a, b) => a.pageNumber - b.pageNumber
            ),
          };
          accumulatedSheet = merged;
          setStudySheet(merged);
        }
        return;
      }

      if (eventName === 'complete') {
        setIsLoadingMorePages(false);
      }
    };

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split('\n\n');
      buffer = parts.pop() || '';
      for (const part of parts) {
        if (part.trim()) {
          processEventBlock(part);
        }
      }
    }

    if (buffer.trim()) {
      processEventBlock(buffer);
    }

    setIsLoadingMorePages(false);

    if (streamError) {
      throw new Error(streamError);
    }

    if (!accumulatedSheet || (accumulatedSheet as StudySheet).pages.length === 0) {
      throw new Error('Gemini did not return study sheet pages. Please try again.');
    }

    const finalSheet = accumulatedSheet as StudySheet;
    safeSetItem(
      `${SHEET_CACHE_PREFIX}${activeBoard}_c${activeClass.classNumber}_${topic.id}`,
      JSON.stringify(finalSheet)
    );
    recordLessonPageRead(finalSheet, 1);
    onRecordsUpdated?.();

    return finalSheet;
  };

  const handleOpenTopicSheet = async (
    topic: CurriculumTopic,
    targetOverride?: {
      classProfile: ClassProfile;
      board: CurriculumBoard;
    }
  ) => {
    const activeClass = targetOverride?.classProfile ?? selectedClass;
    const activeBoard = targetOverride?.board ?? board;

    setActiveTopic(topic);
    setSheetError(null);
    setQuizError(null);
    setSheetInitialPage(1);

    const cacheKey = `${SHEET_CACHE_PREFIX}${activeBoard}_c${activeClass.classNumber}_${topic.id}`;
    const legacyCacheKey = `${SHEET_CACHE_PREFIX}NCERT / CBSE_c${activeClass.classNumber}_${topic.id}`;

    try {
      const cached = safeGetItem(cacheKey) ?? safeGetItem(legacyCacheKey);
      if (cached) {
        const parsed = JSON.parse(cached) as StudySheet;
        if (parsed.pages?.length >= 5) {
          setStudySheet(parsed);
          setIsLoadingMorePages(false);
          setPhase('sheet');
          return;
        }
      }
    } catch {
      // ignore cache errors
    }

    setIsGeneratingSheet(true);

    try {
      await streamGenerateSheet(topic, {
        classProfile: activeClass,
        board: activeBoard,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      const msg =
        err instanceof Error ? err.message : 'Failed to generate Gemini study sheet.';
      setSheetError(msg);
    } finally {
      setIsGeneratingSheet(false);
      setIsLoadingMorePages(false);
      setSheetProgressText('');
    }
  };

  const handleStartQuiz = async () => {
    if (!studySheet || isGeneratingQuiz) return;
    setIsGeneratingQuiz(true);
    setQuizError(null);

    quizAbortRef.current?.abort();
    const controller = new AbortController();
    quizAbortRef.current = controller;

    try {
      const res = await apiFetch('/api/curriculum/questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          classNumber: selectedClass.classNumber,
          className: selectedClass.name,
          thinkingCapability: selectedClass.thinkingCapability,
          questionFramingStyle: selectedClass.questionFramingStyle,
          topicTitle: studySheet.topicTitle,
          questionLimit: FIXED_QUESTION_LIMIT,
          pages: studySheet.pages,
          provider: 'gemini',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate 10-marker test questions.');
      }
      const generatedQuestions = (data.questions || []) as McqQuestion[];
      if (generatedQuestions.length === 0) {
        throw new Error('No test questions were returned for this topic.');
      }
      setQuestions(generatedQuestions);
      setAttempts([]);
      setCoaching(null);
      setCoachingError(null);
      setPhase('quiz');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setQuizError(err instanceof Error ? err.message : 'Failed to create 10-marker test.');
    } finally {
      setIsGeneratingQuiz(false);
    }
  };

  const requestCoachingAnalysis = async (
    completedAttempts: McqAttempt[],
    durationMs: number,
    recordId?: string | null
  ) => {
    if (!studySheet) return;
    setIsLoadingCoaching(true);
    setCoachingError(null);

    const totalAttempted = completedAttempts.length;
    const correctCount = completedAttempts.filter((a) => a.isCorrect).length;
    const precisionPercent =
      totalAttempted > 0 ? Math.round((correctCount / totalAttempted) * 100) : 0;
    const avgTimeSeconds =
      totalAttempted > 0
        ? Number((durationMs / totalAttempted / 1000).toFixed(1))
        : 0;

    try {
      const res = await apiFetch('/api/curriculum/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          className: selectedClass.name,
          topicTitle: studySheet.topicTitle,
          totalAttempted,
          correctCount,
          precisionPercent,
          avgTimeSeconds,
          attempts: completedAttempts.map((a) => ({
            questionNumber: a.questionNumber,
            subtopic: a.subtopic,
            sheetPageRef: a.sheetPageRef,
            isCorrect: a.isCorrect,
            timeMs: a.timeMs,
            prompt: a.prompt,
          })),
          provider: 'gemini',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate Gemini performance coaching.');
      }
      const report = data as TestCoachingReport;
      setCoaching(report);
      if (recordId) {
        updateChapterRecordCoaching(
          recordId,
          report.focusSubtopic,
          report.overallFeedback
        );
        onRecordsUpdated?.();
      }
    } catch (err) {
      setCoachingError(
        err instanceof Error ? err.message : 'Failed to analyze quiz results.'
      );
    } finally {
      setIsLoadingCoaching(false);
    }
  };

  const handleFinishQuiz = (completedAttempts: McqAttempt[], durationMs: number) => {
    setAttempts(completedAttempts);
    setTotalTimeMs(durationMs);
    setQuizError(null);
    setPhase('summary');

    const totalAttempted = completedAttempts.length;
    const correctCount = completedAttempts.filter((a) => a.isCorrect).length;
    const precisionPercent =
      totalAttempted > 0 ? Math.round((correctCount / totalAttempted) * 100) : 0;
    const avgTimeMs = totalAttempted > 0 ? Math.round(durationMs / totalAttempted) : 0;
    const avgTimeSeconds = Number((avgTimeMs / 1000).toFixed(1));
    const topicTitle = studySheet?.topicTitle ?? activeTopic?.title ?? 'Topic Quiz';
    const topicId = studySheet?.topicId ?? activeTopic?.id ?? `c${selectedClass.classNumber}-topic`;
    const recordId = `class-quiz-${Date.now()}`;
    activeRecordIdRef.current = recordId;

    const now = new Date();
    const completedAtLabel = `${now.toLocaleDateString([], {
      month: 'short',
      day: 'numeric',
    })} · ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;

    const chapterRecord: ChapterTestRecord = {
      id: recordId,
      completedAtIso: now.toISOString(),
      completedAtLabel,
      classNumber: selectedClass.classNumber,
      className: selectedClass.name,
      board,
      topicId,
      topicTitle,
      marksObtained: correctCount,
      totalMarks: totalAttempted,
      marksOutOfTen:
        totalAttempted === 10
          ? correctCount
          : Number(((correctCount / Math.max(1, totalAttempted)) * 10).toFixed(1)),
      isTenMarkerTest: totalAttempted === 10,
      precisionPercent,
      totalTimeMs: durationMs,
      avgTimeSeconds,
      focusSubtopic: computeWeakestSubtopic(completedAttempts, topicTitle),
      attempts: completedAttempts,
    };

    saveChapterRecord(chapterRecord);
    onRecordsUpdated?.();

    onRecordSession({
      id: recordId,
      completedAt: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      operationsLabel: `${selectedClass.name}: ${topicTitle}`,
      rangeLabel: board,
      totalSums: totalAttempted,
      correctCount,
      accuracyPercent: precisionPercent,
      totalTimeMs: durationMs,
      avgTimeMs,
      attempts: completedAttempts.map((a) => ({
        sumId: a.questionId,
        expression: a.prompt,
        hasEqualsInExpression: true,
        userAnswer: a.selectedIndex + 1,
        correctAnswer: a.correctIndex + 1,
        isCorrect: a.isCorrect,
        timeMs: a.timeMs,
      })),
    });

    void requestCoachingAnalysis(completedAttempts, durationMs, recordId);
  };

  const handleReviewSheetPage = (pageNum: number) => {
    setSheetInitialPage(pageNum);
    setPhase('sheet');
  };

  // Dedicated immediate generating view when starting a brand-new sheet from browse
  if (phase === 'browse' && isGeneratingSheet && activeTopic) {
    return (
      <section
        aria-label="Generating Gemini AI study sheet"
        className="rounded-xl border border-slate-200 bg-white p-8 sm:p-10"
      >
        <div className="max-w-xl">
          <div className="text-xs font-medium text-slate-500">
            {selectedClass.name} · {board} · Gemini AI Study Sheet
          </div>
          <h2 className="mt-2 text-2xl font-bold text-slate-900">
            Preparing 10-Page Study Sheet: {activeTopic.title}
          </h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            {sheetProgressText || 'Generating core concepts, rules, worked examples, and speed-solving tricks tailored to your class...'}
          </p>

          <div className="mt-6 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div className="h-full w-1/2 rounded-full bg-blue-600 animate-pulse" />
          </div>

          <div className="mt-6">
            <button
              type="button"
              onClick={() => {
                sheetAbortRef.current?.abort();
                setIsGeneratingSheet(false);
                setActiveTopic(null);
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Cancel
            </button>
          </div>
        </div>
      </section>
    );
  }

  // Phase 2: 10-Page Study Sheet Reader
  if (phase === 'sheet' && studySheet && activeTopic) {
    return (
      <StudySheetReader
        sheet={studySheet}
        initialPage={sheetInitialPage}
        isGeneratingQuiz={isGeneratingQuiz}
        isLoadingMorePages={isLoadingMorePages}
        quizError={quizError}
        onBackToTopics={() => setPhase('browse')}
        onStartQuiz={handleStartQuiz}
        onPageViewed={(pageNum) => {
          recordLessonPageRead(studySheet, pageNum);
          onRecordsUpdated?.();
        }}
      />
    );
  }

  // Phase 3: 4-Option MCQ Quiz
  if (phase === 'quiz' && studySheet && questions.length > 0) {
    return (
      <TopicQuizStage
        classNameLabel={selectedClass.name}
        topicTitle={studySheet.topicTitle}
        questions={questions}
        onBackToSheet={(pageRef) => {
          if (pageRef) setSheetInitialPage(pageRef);
          setPhase('sheet');
        }}
        onFinishQuiz={handleFinishQuiz}
      />
    );
  }

  // Phase 4: Summary, Coaching & Share
  if (phase === 'summary' && studySheet) {
    return (
      <TestSummaryStage
        classNumber={selectedClass.classNumber}
        classNameLabel={selectedClass.name}
        board={board}
        topicTitle={studySheet.topicTitle}
        attempts={attempts}
        totalTimeMs={totalTimeMs}
        coaching={coaching}
        isLoadingCoaching={isLoadingCoaching}
        coachingError={coachingError}
        isGeneratingQuiz={isGeneratingQuiz}
        quizError={quizError}
        onRetryCoaching={() =>
          requestCoachingAnalysis(attempts, totalTimeMs, activeRecordIdRef.current)
        }
        onReviewSheetPage={handleReviewSheetPage}
        onRetakeQuiz={handleStartQuiz}
        onBackToTopics={() => setPhase('browse')}
        onViewChapterRecords={onNavigateToRecords}
      />
    );
  }

  // Phase 1: Class List & Topic Selection
  return (
    <section aria-label="Class curriculum and study sheets" className="space-y-6">
      {/* Class Selector */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="border-b border-slate-200 pb-5">
          <h2 className="text-xl font-bold text-slate-900">
            Select Your Class · NCERT Curriculum
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Gemini AI builds 10-page NCERT study sheets and end-of-chapter 10-marker tests tailored to your class.
          </p>
        </div>

        {/* Classes 1 to 12 Selector Grid */}
        <div className="mt-5 grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
          {CLASS_PROFILES.map((cls) => {
            const isSelected = cls.classNumber === selectedClassNum;
            return (
              <button
                key={cls.classNumber}
                type="button"
                onClick={() => setSelectedClassNum(cls.classNumber)}
                className={`min-h-[54px] rounded-lg border px-3 py-2 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                  isSelected
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                }`}
              >
                <div className="text-sm font-bold whitespace-nowrap">{cls.name}</div>
                <div
                  className={`text-[11px] truncate ${
                    isSelected ? 'text-blue-100' : 'text-slate-500'
                  }`}
                >
                  {cls.stage}
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Class Cognitive Profile */}
        <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50/70 p-4">
          <div className="max-w-3xl">
            <div className="text-xs font-medium text-slate-500">
              {selectedClass.name} · {selectedClass.stage} · Ages {selectedClass.ageRange}
            </div>
            <p className="mt-1 text-sm font-medium text-slate-900">
              Thinking Capability: {selectedClass.thinkingCapability}
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Question Framing: {selectedClass.questionFramingStyle}
            </p>
          </div>
        </div>
      </div>

      {/* Topics List */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="border-b border-slate-200 pb-4 mb-5">
          <h3 className="text-lg font-bold text-slate-900">
            {selectedClass.name} Core Topics ({displayedTopics.length})
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Open any topic’s Gemini AI 10-page study sheet and take the 10-marker test at the end.
          </p>
        </div>

        {sheetError && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
          >
            {sheetError}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {displayedTopics.map((topic) => {
            const cachedExists = cachedTopicIds.has(topic.id);

            return (
              <article
                key={topic.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 p-5 hover:border-slate-300 transition-colors"
              >
                <div>
                  <div className="text-xs font-medium text-slate-500">
                    {selectedClass.name} · {topic.difficultyBand}
                  </div>
                  <h4 className="mt-1.5 text-base font-bold text-slate-900">
                    {topic.title}
                  </h4>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                    {topic.subtitle}
                  </p>

                  <div className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-700 space-y-1.5">
                    <div>
                      <strong className="text-slate-900">Thinking Focus:</strong>{' '}
                      {topic.thinkingFocus}
                    </div>
                    <div>
                      <strong className="text-slate-900">Core Topics:</strong>{' '}
                      {topic.coreSubtopics.join(' · ')}
                    </div>
                    <div className="text-slate-500">
                      <strong className="text-slate-700">Book Alignment:</strong>{' '}
                      {topic.bookUpdateNote}
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    10 pages · 10-marker test
                  </span>

                  <button
                    type="button"
                    disabled={isGeneratingSheet}
                    onClick={() => handleOpenTopicSheet(topic)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-400 whitespace-nowrap shrink-0"
                  >
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    {cachedExists ? 'Open Sheet' : 'Open 10-Page Sheet'}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
