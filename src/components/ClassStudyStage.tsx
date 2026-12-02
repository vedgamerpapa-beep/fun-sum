import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import {
  BASELINE_TOPICS_BY_CLASS,
  CLASS_PROFILES,
  CURRICULUM_BOARDS,
} from '../data/classCurriculum';
import {
  ChapterTestRecord,
  ClassProfile,
  CurriculumBoard,
  CurriculumTopic,
  McqAttempt,
  McqQuestion,
  SheetAiProvider,
  StudyPage,
  StudySheet,
  SyncedClassTopics,
  TestCoachingReport,
  TopicRefreshQuota,
} from '../types/curriculum';
import { SessionSummary } from '../types/math';
import {
  computeWeakestSubtopic,
  saveChapterRecord,
  updateChapterRecordCoaching,
} from '../utils/chapterRecords';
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

const MAX_MONTHLY_REFRESHES = 3;
const TOPIC_CACHE_PREFIX = 'sumcraft_class_topics_v2_';
const SHEET_CACHE_PREFIX = 'sumcraft_study_sheet_v2_';
const REFRESH_QUOTA_KEY = 'sumcraft_topic_refresh_quota_v1';
const AI_PROVIDER_KEY = 'sumcraft_ai_provider_v1';

function readStoredProvider(): SheetAiProvider {
  try {
    const saved = window.localStorage.getItem(AI_PROVIDER_KEY);
    if (saved === 'gemini' || saved === 'chatgpt') {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'chatgpt';
}

function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function getCurrentMonthKey(): string {
  return new Date().toISOString().slice(0, 7); // YYYY-MM
}

function getFormattedToday(): string {
  return new Date().toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function getQuotaEntryKey(monthKey: string, classNumber: number, topicId: string): string {
  return `${monthKey}__c${classNumber}__${topicId}`;
}

function readQuotaStore(): Record<string, TopicRefreshQuota> {
  try {
    const raw = window.localStorage.getItem(REFRESH_QUOTA_KEY);
    return raw ? (JSON.parse(raw) as Record<string, TopicRefreshQuota>) : {};
  } catch {
    return {};
  }
}

function getTopicQuota(classNumber: number, topicId: string): TopicRefreshQuota {
  const monthKey = getCurrentMonthKey();
  const store = readQuotaStore();
  const entry = store[getQuotaEntryKey(monthKey, classNumber, topicId)];
  if (entry && entry.monthKey === monthKey) {
    return entry;
  }
  return {
    used: 0,
    max: MAX_MONTHLY_REFRESHES,
    monthKey,
    lastRefreshedAt: null,
  };
}

function incrementTopicQuota(classNumber: number, topicId: string): TopicRefreshQuota {
  const monthKey = getCurrentMonthKey();
  const store = readQuotaStore();
  const key = getQuotaEntryKey(monthKey, classNumber, topicId);
  const current = getTopicQuota(classNumber, topicId);
  const updated: TopicRefreshQuota = {
    used: Math.min(MAX_MONTHLY_REFRESHES, current.used + 1),
    max: MAX_MONTHLY_REFRESHES,
    monthKey,
    lastRefreshedAt: new Date().toISOString(),
  };
  store[key] = updated;
  try {
    window.localStorage.setItem(REFRESH_QUOTA_KEY, JSON.stringify(store));
  } catch {
    // ignore storage errors
  }
  return updated;
}

export function ClassStudyStage({
  onRecordSession,
  initialSelection,
  onNavigateToRecords,
  onRecordsUpdated,
}: ClassStudyStageProps) {
  const [selectedClassNum, setSelectedClassNum] = useState<number>(6);
  const [board, setBoard] = useState<CurriculumBoard>('NCERT / CBSE');
  const [questionLimit, setQuestionLimit] = useState<number>(10);
  const [aiProvider, setAiProvider] = useState<SheetAiProvider>(readStoredProvider);
  const aiProviderRef = useRef<SheetAiProvider>(aiProvider);
  const [providerStatus, setProviderStatus] = useState<{
    chatgptConfigured: boolean;
    geminiConfigured: boolean;
    openAiModel: string;
  } | null>(null);
  const [phase, setPhase] = useState<StudyPhase>('browse');
  const activeRecordIdRef = useRef<string | null>(null);

  const handleSelectProvider = (next: SheetAiProvider) => {
    setAiProvider(next);
    aiProviderRef.current = next;
    setSheetError(null);
    setRefreshError(null);
    try {
      window.localStorage.setItem(AI_PROVIDER_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    let active = true;
    fetch('/api/curriculum/providers')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) {
          setProviderStatus(data);
        }
      })
      .catch(() => {
        // ignore provider probe error
      });
    return () => {
      active = false;
    };
  }, []);

  // Synced topics state
  const [syncedData, setSyncedData] = useState<SyncedClassTopics | null>(null);
  const [isSyncingTopics, setIsSyncingTopics] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Active topic & 10-page study sheet state
  const [activeTopic, setActiveTopic] = useState<CurriculumTopic | null>(null);
  const [studySheet, setStudySheet] = useState<StudySheet | null>(null);
  const [sheetInitialPage, setSheetInitialPage] = useState<number>(1);
  const [isGeneratingSheet, setIsGeneratingSheet] = useState(false);
  const [isLoadingMorePages, setIsLoadingMorePages] = useState(false);
  const [isRefreshingSheet, setIsRefreshingSheet] = useState(false);
  const [sheetProgressText, setSheetProgressText] = useState<string>('');
  const [sheetError, setSheetError] = useState<string | null>(null);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [quotaVersion, setQuotaVersion] = useState<number>(0);
  const sheetAbortRef = useRef<AbortController | null>(null);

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

  const selectedClass =
    CLASS_PROFILES.find((c) => c.classNumber === selectedClassNum) ?? CLASS_PROFILES[5];
  const todayDate = getTodayIsoDate();

  // Apply external jump target from Chapter Records
  useEffect(() => {
    if (!initialSelection) return;
    const targetClass =
      CLASS_PROFILES.find((c) => c.classNumber === initialSelection.classNumber) ??
      CLASS_PROFILES[5];
    const targetBoard = initialSelection.board;

    setSelectedClassNum(targetClass.classNumber);
    setBoard(targetBoard);
    setPhase('browse');
    setSheetError(null);
    setRefreshError(null);
    setQuizError(null);

    if (initialSelection.topicId) {
      const targetTopics = BASELINE_TOPICS_BY_CLASS[targetClass.classNumber] ?? [];
      const matched = targetTopics.find((t) => t.id === initialSelection.topicId);
      const cacheKey = `${SHEET_CACHE_PREFIX}${targetBoard}_c${targetClass.classNumber}_${initialSelection.topicId}`;
      try {
        const cached = window.localStorage.getItem(cacheKey);
        if (cached) {
          const parsed = JSON.parse(cached) as StudySheet;
          if (parsed.pages?.length >= 5) {
            const fallbackTopic: CurriculumTopic = matched ?? {
              id: initialSelection.topicId,
              title: parsed.topicTitle,
              subtitle: parsed.summaryOverview || 'Synced chapter topic',
              thinkingFocus: targetClass.thinkingCapability,
              coreSubtopics: [],
              bookUpdateNote: '',
              isUpdatedToday: true,
              difficultyBand: targetClass.stage,
              recommendedQuestionLimit: 10,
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
              recommendedQuestionLimit: 10,
            }
          : undefined);

      if (targetTopic) {
        void handleOpenTopicSheet(targetTopic, false, {
          classProfile: targetClass,
          board: targetBoard,
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSelection]);

  // Load cached daily sync for (board, classNumber, todayDate) if already synced today
  useEffect(() => {
    setSyncError(null);
    const cacheKey = `${TOPIC_CACHE_PREFIX}${board}_${selectedClassNum}_${todayDate}`;
    try {
      const raw = window.localStorage.getItem(cacheKey);
      if (raw) {
        setSyncedData(JSON.parse(raw) as SyncedClassTopics);
        return;
      }
    } catch {
      // ignore localStorage read errors
    }
    setSyncedData(null);
  }, [board, selectedClassNum, todayDate]);

  const displayedTopics: CurriculumTopic[] =
    syncedData?.topics ?? BASELINE_TOPICS_BY_CLASS[selectedClassNum] ?? [];

  const getSheetCacheKey = (classNum: number, topicId: string) =>
    `${SHEET_CACHE_PREFIX}${board}_c${classNum}_${topicId}`;

  const hasCachedSheet = (classNum: number, topicId: string): boolean => {
    try {
      return Boolean(window.localStorage.getItem(getSheetCacheKey(classNum, topicId)));
    } catch {
      return false;
    }
  };

  const handleSyncDailyTopics = async () => {
    setIsSyncingTopics(true);
    setSyncError(null);
    try {
      const baseline = BASELINE_TOPICS_BY_CLASS[selectedClassNum] ?? [];
      const res = await fetch('/api/curriculum/topics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          classNumber: selectedClass.classNumber,
          className: selectedClass.name,
          thinkingCapability: selectedClass.thinkingCapability,
          questionFramingStyle: selectedClass.questionFramingStyle,
          board,
          todayDate,
          baselineTopics: baseline,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not sync daily syllabus updates.');
      }

      const nextSynced = data as SyncedClassTopics;
      setSyncedData(nextSynced);
      try {
        const cacheKey = `${TOPIC_CACHE_PREFIX}${board}_${selectedClassNum}_${todayDate}`;
        window.localStorage.setItem(cacheKey, JSON.stringify(nextSynced));
      } catch {
        // ignore quota errors
      }
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Failed to sync daily topics.');
    } finally {
      setIsSyncingTopics(false);
    }
  };

  const streamGenerateSheet = async (
    topic: CurriculumTopic,
    refreshNumber: number,
    targetOverride?: {
      classProfile: ClassProfile;
      board: CurriculumBoard;
      provider?: SheetAiProvider;
    }
  ): Promise<StudySheet> => {
    const activeClass = targetOverride?.classProfile ?? selectedClass;
    const activeBoard = targetOverride?.board ?? board;
    const activeProvider = targetOverride?.provider ?? aiProviderRef.current;
    const providerLabel = activeProvider === 'chatgpt' ? 'ChatGPT' : 'Gemini AI';
    const endpoint =
      activeProvider === 'chatgpt'
        ? '/api/curriculum/chatgpt-sheet-stream'
        : '/api/curriculum/sheet-stream';
    const variationSeed = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    setSheetProgressText(`Connecting to ${providerLabel} sheet stream (Pages 1–3)...`);

    sheetAbortRef.current?.abort();
    const controller = new AbortController();
    sheetAbortRef.current = controller;

    const res = await fetch(endpoint, {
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
        refreshNumber,
        variationSeed,
        provider: activeProvider,
      }),
    });

    if (!res.ok || !res.body) {
      const errBody = await res
        .json()
        .catch(() => ({ error: `Failed to connect to ${providerLabel} sheet stream.` }));
      throw new Error(errBody.error || `Failed to generate ${providerLabel} study sheet.`);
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
        setIsRefreshingSheet(false);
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
      throw new Error('AI did not return study sheet pages. Please try again.');
    }

    const finalSheet = accumulatedSheet as StudySheet;
    try {
      window.localStorage.setItem(
        `${SHEET_CACHE_PREFIX}${activeBoard}_c${activeClass.classNumber}_${topic.id}`,
        JSON.stringify(finalSheet)
      );
      onRecordsUpdated?.();
    } catch {
      // ignore storage quota
    }

    return finalSheet;
  };

  const handleOpenTopicSheet = async (
    topic: CurriculumTopic,
    forceRefresh = false,
    targetOverride?: {
      classProfile: ClassProfile;
      board: CurriculumBoard;
      provider?: SheetAiProvider;
    }
  ) => {
    const activeClass = targetOverride?.classProfile ?? selectedClass;
    const activeBoard = targetOverride?.board ?? board;
    const activeProvider = targetOverride?.provider ?? aiProviderRef.current;

    setActiveTopic(topic);
    setSheetError(null);
    setRefreshError(null);
    setQuizError(null);
    setSheetInitialPage(1);

    const cacheKey = `${SHEET_CACHE_PREFIX}${activeBoard}_c${activeClass.classNumber}_${topic.id}`;

    if (!forceRefresh) {
      try {
        const cached = window.localStorage.getItem(cacheKey);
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
    }

    if (forceRefresh) {
      const quota = getTopicQuota(activeClass.classNumber, topic.id);
      if (quota.used >= quota.max) {
        setRefreshError(
          `Monthly refresh limit reached (0 of ${quota.max} refreshes left for ${topic.title} in ${activeClass.name} this month).`
        );
        return;
      }
      setIsRefreshingSheet(true);
    } else {
      setIsGeneratingSheet(true);
    }

    try {
      const currentQuota = getTopicQuota(activeClass.classNumber, topic.id);
      const nextRefreshNumber = forceRefresh ? currentQuota.used + 1 : 0;

      await streamGenerateSheet(topic, nextRefreshNumber, {
        classProfile: activeClass,
        board: activeBoard,
        provider: activeProvider,
      });

      if (forceRefresh) {
        incrementTopicQuota(activeClass.classNumber, topic.id);
        setQuotaVersion((v) => v + 1);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      const msg =
        err instanceof Error ? err.message : 'Failed to generate AI study sheet.';
      if (forceRefresh) {
        setRefreshError(msg);
      } else {
        setSheetError(msg);
      }
    } finally {
      setIsGeneratingSheet(false);
      setIsRefreshingSheet(false);
      setIsLoadingMorePages(false);
      setSheetProgressText('');
    }
  };

  const handleStartQuiz = async () => {
    if (!studySheet) return;
    setIsGeneratingQuiz(true);
    setQuizError(null);
    try {
      const res = await fetch('/api/curriculum/questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          classNumber: selectedClass.classNumber,
          className: selectedClass.name,
          thinkingCapability: selectedClass.thinkingCapability,
          questionFramingStyle: selectedClass.questionFramingStyle,
          topicTitle: studySheet.topicTitle,
          questionLimit,
          pages: studySheet.pages,
          provider: studySheet.provider ?? aiProviderRef.current,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate topic quiz questions.');
      }
      const generatedQuestions = (data.questions || []) as McqQuestion[];
      if (generatedQuestions.length === 0) {
        throw new Error('No questions were returned for this topic.');
      }
      setQuestions(generatedQuestions);
      setAttempts([]);
      setCoaching(null);
      setCoachingError(null);
      setPhase('quiz');
    } catch (err) {
      setQuizError(err instanceof Error ? err.message : 'Failed to create quiz.');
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
      const res = await fetch('/api/curriculum/analyze', {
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
          provider: studySheet.provider ?? aiProviderRef.current,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate performance coaching.');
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
        aria-label="Generating AI study sheet"
        className="rounded-xl border border-slate-200 bg-white p-8 sm:p-10"
      >
        <div className="max-w-xl">
          <div className="text-xs font-medium text-slate-500">
            {selectedClass.name} · {board} ·{' '}
            {aiProvider === 'chatgpt'
              ? `ChatGPT Sheet Stream (${providerStatus?.openAiModel || 'gpt-4o-mini'})`
              : 'Gemini AI Sheet Stream'}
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
    // quotaVersion referenced to ensure fresh read on quota update
    void quotaVersion;
    const activeQuota = getTopicQuota(selectedClass.classNumber, activeTopic.id);
    return (
      <StudySheetReader
        sheet={studySheet}
        questionLimit={questionLimit}
        initialPage={sheetInitialPage}
        isGeneratingQuiz={isGeneratingQuiz}
        isLoadingMorePages={isLoadingMorePages}
        isRefreshingSheet={isRefreshingSheet}
        refreshesUsed={activeQuota.used}
        maxMonthlyRefreshes={activeQuota.max}
        quizError={quizError}
        refreshError={refreshError}
        onChangeQuestionLimit={setQuestionLimit}
        onRefreshSheet={() => handleOpenTopicSheet(activeTopic, true)}
        onBackToTopics={() => setPhase('browse')}
        onStartQuiz={handleStartQuiz}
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
        classNameLabel={selectedClass.name}
        board={board}
        topicTitle={studySheet.topicTitle}
        attempts={attempts}
        totalTimeMs={totalTimeMs}
        coaching={coaching}
        isLoadingCoaching={isLoadingCoaching}
        coachingError={coachingError}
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

  // Phase 1: Class List, Daily Book Update Sync & Topic Selection
  return (
    <section aria-label="Class curriculum and daily study sheets" className="space-y-6">
      {/* Class Selector & Curriculum Board */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Select Your Class & Curriculum
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              AI builds fresh 10-page study sheets for each topic, with 3 monthly refreshes per independent topic in your selected class.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-700 whitespace-nowrap">
                Sheet Stream:
              </span>
              <div
                role="group"
                aria-label="Study sheet stream provider"
                className="flex items-center gap-1 rounded-lg bg-slate-100 p-1"
              >
                <button
                  type="button"
                  onClick={() => handleSelectProvider('chatgpt')}
                  className={`min-h-[32px] rounded-md px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    aiProvider === 'chatgpt'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  ChatGPT
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectProvider('gemini')}
                  className={`min-h-[32px] rounded-md px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    aiProvider === 'gemini'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Gemini
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="board-select" className="text-xs font-semibold text-slate-700 whitespace-nowrap">
                Book Standard:
              </label>
              <select
                id="board-select"
                value={board}
                onChange={(e) => setBoard(e.target.value as CurriculumBoard)}
                className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {CURRICULUM_BOARDS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          </div>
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

        {/* Selected Class Cognitive Profile + Daily Sync Bar */}
        <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl">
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

            <div className="flex flex-col items-start sm:items-end gap-2 shrink-0">
              <button
                type="button"
                onClick={handleSyncDailyTopics}
                disabled={isSyncingTopics}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isSyncingTopics ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                {isSyncingTopics
                  ? 'Checking Book Updates...'
                  : 'Sync Today’s Book Updates'}
              </button>
              <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                <Calendar className="h-3 w-3" aria-hidden="true" />
                {syncedData
                  ? `Synced for ${syncedData.syncedDate}`
                  : `Baseline ready · ${getFormattedToday()}`}
              </span>
            </div>
          </div>

          {syncedData && (
            <div className="mt-3 border-t border-slate-200 pt-3 text-xs text-slate-700 space-y-2">
              <div>
                <strong>Daily Syllabus Update:</strong> {syncedData.updateSummary}
              </div>
              {syncedData.sources.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600">
                  <span className="font-semibold text-slate-700">Book References:</span>
                  {syncedData.sources.map((src, i) => (
                    <a
                      key={i}
                      href={src.uri}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-blue-700 hover:underline truncate max-w-[220px]"
                    >
                      <span className="truncate">{src.title}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}

          {syncError && (
            <div
              role="alert"
              className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-800"
            >
              {syncError}
            </div>
          )}
        </div>
      </div>

      {/* Question Limit Bar + Topics List */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 mb-5">
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              {selectedClass.name} Core Topics ({displayedTopics.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Set your question limit, open any topic’s AI 10-page study sheet, or refresh for brand-new material (3 refreshes/month per topic).
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <label
              htmlFor="topic-question-limit"
              className="text-xs font-semibold text-slate-700 whitespace-nowrap"
            >
              Test Question Limit:
            </label>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {[5, 10, 15, 20].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setQuestionLimit(num)}
                  className={`min-h-[32px] rounded-md px-2.5 text-xs font-mono font-semibold tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                    questionLimit === num
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {num}
                </button>
              ))}
            </div>
            <input
              id="topic-question-limit"
              type="number"
              min={3}
              max={30}
              value={questionLimit}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (!Number.isNaN(v)) {
                  setQuestionLimit(Math.max(3, Math.min(30, v)));
                }
              }}
              className="w-16 min-h-[36px] rounded-lg border border-slate-300 bg-white px-2 py-1 text-center font-mono text-xs font-semibold text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        {(sheetError || refreshError) && (
          <div
            role="alert"
            className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
          >
            <span>{sheetError || refreshError}</span>
            {activeTopic &&
              (sheetError || refreshError || '').includes('OPENAI_API_KEY') && (
                <button
                  type="button"
                  onClick={() => {
                    handleSelectProvider('gemini');
                    void handleOpenTopicSheet(activeTopic, Boolean(refreshError), {
                      classProfile: selectedClass,
                      board,
                      provider: 'gemini',
                    });
                  }}
                  className="inline-flex min-h-[32px] items-center rounded-md border border-red-300 bg-white px-3 py-1 text-xs font-semibold text-red-800 hover:bg-red-100 whitespace-nowrap shrink-0"
                >
                  Use Gemini Stream & Retry
                </button>
              )}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {displayedTopics.map((topic) => {
            void quotaVersion;
            const quota = getTopicQuota(selectedClass.classNumber, topic.id);
            const refreshesLeft = Math.max(0, quota.max - quota.used);
            const cachedExists = hasCachedSheet(selectedClass.classNumber, topic.id);
            const isThisRefreshing = isRefreshingSheet && activeTopic?.id === topic.id;

            return (
              <article
                key={topic.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 p-5 hover:border-slate-300 transition-colors"
              >
                <div>
                  <div className="text-xs font-medium text-slate-500">
                    {selectedClass.name} · {topic.difficultyBand}
                    {topic.isUpdatedToday ? ' · Updated Today' : ''} ·{' '}
                    <span className="tabular-nums">
                      {refreshesLeft}/{quota.max} monthly refreshes left
                    </span>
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
                    10 pages · {questionLimit} Qs
                  </span>

                  <div className="flex items-center gap-2">
                    {cachedExists && (
                      <button
                        type="button"
                        disabled={refreshesLeft <= 0 || isRefreshingSheet || isGeneratingSheet}
                        onClick={() => handleOpenTopicSheet(topic, true)}
                        title={
                          refreshesLeft <= 0
                            ? 'Monthly refresh limit reached (0/3 left)'
                            : 'Generate fresh AI study material for this topic'
                        }
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${isThisRefreshing ? 'animate-spin' : ''}`}
                          aria-hidden="true"
                        />
                        {isThisRefreshing ? 'Refreshing...' : `Refresh (${refreshesLeft})`}
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isGeneratingSheet || isRefreshingSheet}
                      onClick={() => handleOpenTopicSheet(topic, false)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-400 whitespace-nowrap shrink-0"
                    >
                      <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      {cachedExists ? 'Open Sheet' : 'Open 10-Page Sheet'}
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
