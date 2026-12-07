import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import type { ClassChapterTarget } from './components/ClassStudyStage';
import { ConfigPanel } from './components/ConfigPanel';
import { Header } from './components/Header';
import { PracticeStage } from './components/PracticeStage';
import { decodeSharedPayload } from './components/TestSummaryStage';
import { CurriculumBoard, SharedTestPayload } from './types/curriculum';
import { JourneyNavIcon } from './components/RankEmblem';
import { AppSection, GeneratorConfig, MathSum, SessionSummary } from './types/math';
import { isApexLevelReached, JOURNEY_UPDATED_EVENT } from './utils/learnerJourney';
import { generateSumsBatch } from './utils/mathGenerator';
import { safeGetItem, safeSetItem } from './utils/safeStorage';

const ClassStudyStage = lazy(() =>
  import('./components/ClassStudyStage').then((m) => ({ default: m.ClassStudyStage }))
);
const ChapterRecordsStage = lazy(() =>
  import('./components/ChapterRecordsStage').then((m) => ({ default: m.ChapterRecordsStage }))
);
const LearnerJourneyStage = lazy(() =>
  import('./components/LearnerJourneyStage').then((m) => ({ default: m.LearnerJourneyStage }))
);
const SessionLog = lazy(() =>
  import('./components/SessionLog').then((m) => ({ default: m.SessionLog }))
);
const SharedReportView = lazy(() =>
  import('./components/SharedReportView').then((m) => ({ default: m.SharedReportView }))
);

const DEFAULT_CONFIG: GeneratorConfig = {
  operations: ['add', 'sub'],
  preset: 'primary',
  classLevel: null,
  minNumber: 2,
  maxNumber: 50,
  count: 10,
  presentation: 'horizontal',
  allowNegatives: false,
  threeTermSums: false,
  timesTableFocus: null,
  timedMode: false,
};

const STORAGE_KEY = 'sumcraft_sessions_v1';

function StageFallback() {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
      Loading view...
    </div>
  );
}

export default function App() {
  const [config, setConfig] = useState<GeneratorConfig>(DEFAULT_CONFIG);
  const [sums, setSums] = useState<MathSum[]>(() => generateSumsBatch(DEFAULT_CONFIG));
  const [activeSection, setActiveSection] = useState<AppSection>('practice');
  const [recordsRefreshTick, setRecordsRefreshTick] = useState<number>(0);
  const [classChapterTarget, setClassChapterTarget] = useState<ClassChapterTarget | null>(null);
  const [sharedReport, setSharedReport] = useState<SharedTestPayload | null>(() => {
    const hash = window.location.hash;
    if (hash.startsWith('#report=')) {
      return decodeSharedPayload(hash.slice('#report='.length));
    }
    return null;
  });

  const [sessions, setSessions] = useState<SessionSummary[]>(() => {
    try {
      const raw = safeGetItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SessionSummary[]) : [];
    } catch {
      return [];
    }
  });
  const [isApexAchieved, setIsApexAchieved] = useState<boolean>(() => isApexLevelReached());

  useEffect(() => {
    safeSetItem(STORAGE_KEY, JSON.stringify(sessions.slice(0, 25)));
    setIsApexAchieved(isApexLevelReached());
  }, [sessions]);

  useEffect(() => {
    setIsApexAchieved(isApexLevelReached());
  }, [recordsRefreshTick]);

  useEffect(() => {
    const handleJourneyUpdate = () => {
      setIsApexAchieved(isApexLevelReached());
      setRecordsRefreshTick((t) => t + 1);
    };
    window.addEventListener(JOURNEY_UPDATED_EVENT, handleJourneyUpdate);
    return () => window.removeEventListener(JOURNEY_UPDATED_EVENT, handleJourneyUpdate);
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash;
      if (hash.startsWith('#report=')) {
        setSharedReport(decodeSharedPayload(hash.slice('#report='.length)));
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const regenerateWithConfig = useCallback((targetConfig: GeneratorConfig) => {
    setSums(generateSumsBatch(targetConfig));
  }, []);

  const handleConfigChange = useCallback(
    (next: GeneratorConfig) => {
      const generatorFieldsChanged =
        next.classLevel !== config.classLevel ||
        next.minNumber !== config.minNumber ||
        next.maxNumber !== config.maxNumber ||
        next.count !== config.count ||
        next.allowNegatives !== config.allowNegatives ||
        next.threeTermSums !== config.threeTermSums ||
        next.timesTableFocus !== config.timesTableFocus ||
        next.operations.join(',') !== config.operations.join(',');

      setConfig(next);
      if (generatorFieldsChanged) {
        regenerateWithConfig(next);
      }
    },
    [config, regenerateWithConfig]
  );

  const handleCompleteSession = useCallback((summary: SessionSummary) => {
    setSessions((prev) => {
      const next = [summary, ...prev];
      safeSetItem(STORAGE_KEY, JSON.stringify(next.slice(0, 25)));
      return next;
    });
    setRecordsRefreshTick((t) => t + 1);
  }, []);

  const handlePracticeMissed = useCallback((missedSums: MathSum[]) => {
    setSums(missedSums);
    setActiveSection('practice');
  }, []);

  const handleHeaderNewSet = useCallback(() => {
    setSharedReport(null);
    regenerateWithConfig(config);
    if (
      activeSection === 'history' ||
      activeSection === 'classes' ||
      activeSection === 'records' ||
      activeSection === 'journey'
    ) {
      setActiveSection('practice');
    }
  }, [activeSection, config, regenerateWithConfig]);

  const handleDismissSharedReport = useCallback(() => {
    setSharedReport(null);
    if (window.location.hash.startsWith('#report=')) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    setActiveSection('classes');
  }, []);

  const handleSelectSection = useCallback((section: AppSection) => {
    setSharedReport(null);
    setActiveSection(section);
  }, []);

  const handleOpenClassChapter = useCallback(
    (classNumber: number, board: CurriculumBoard, topicId?: string, topicTitle?: string) => {
      setClassChapterTarget({
        classNumber,
        board,
        topicId,
        topicTitle,
        nonce: Date.now(),
      });
      setSharedReport(null);
      setActiveSection('classes');
    },
    []
  );

  const showConfigSidebar =
    activeSection !== 'classes' &&
    activeSection !== 'records' &&
    activeSection !== 'journey';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <div className="no-print border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-6 py-4">
          <div className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900">
            Created by Ved
          </div>
          <div className="text-sm sm:text-base font-bold tracking-wide text-blue-800 uppercase">
            PM SHRI Kendriya Vidyalaya
          </div>
        </div>
      </div>

      <Header
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        onGenerateNewSet={handleHeaderNewSet}
        isApexAchieved={isApexAchieved}
      />

      <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {sharedReport ? (
          <Suspense fallback={<StageFallback />}>
            <SharedReportView
              report={sharedReport}
              onDismiss={handleDismissSharedReport}
            />
          </Suspense>
        ) : (
          <>
            {/* Workspace Intro & Mode Switcher */}
            <div className="no-print mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
                  {activeSection === 'classes'
                    ? 'Class Curriculum & Study Sheets'
                    : activeSection === 'records'
                      ? 'Chapter Records & 10-Marker Marks'
                      : activeSection === 'journey'
                        ? 'Learner Journey Through Levels'
                        : 'Maths Sums Generator'}
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  {activeSection === 'classes'
                    ? 'Pick your class, read its 10-page NCERT core topic sheet, and take the 10-marker test.'
                    : activeSection === 'records'
                      ? 'Overview of past chapters studied so far and marks obtained in each end-of-chapter 10-marker test.'
                      : activeSection === 'journey'
                        ? 'Earn experience from studied lessons and solved practice tests to unlock higher levels.'
                        : 'Practice arithmetic interactively with worked steps or study NCERT class sheets.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1">
                <button
                  type="button"
                  onClick={() => handleSelectSection('practice')}
                  className={`min-h-[36px] rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 ${
                    activeSection === 'practice'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Interactive Practice
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectSection('classes')}
                  className={`min-h-[36px] rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 ${
                    activeSection === 'classes'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Class Study
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectSection('records')}
                  className={`min-h-[36px] rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 ${
                    activeSection === 'records'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Chapter Records
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectSection('journey')}
                  className={`inline-flex items-center gap-1.5 min-h-[36px] rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 ${
                    isApexAchieved
                      ? activeSection === 'journey'
                        ? 'border-2 border-amber-400 bg-amber-50 text-amber-900 shadow-xs'
                        : 'border border-amber-400 bg-amber-50/70 text-amber-900 hover:bg-amber-100/70'
                      : activeSection === 'journey'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <JourneyNavIcon isApexAchieved={isApexAchieved} className="h-3.5 w-3.5" />
                  Learner Journey
                </button>
              </div>
            </div>

            {activeSection === 'classes' ? (
              <Suspense fallback={<StageFallback />}>
                <ClassStudyStage
                  onRecordSession={handleCompleteSession}
                  initialSelection={classChapterTarget}
                  onNavigateToRecords={() => handleSelectSection('records')}
                  onRecordsUpdated={() => setRecordsRefreshTick((t) => t + 1)}
                />
              </Suspense>
            ) : activeSection === 'records' ? (
              <Suspense fallback={<StageFallback />}>
                <ChapterRecordsStage
                  refreshTrigger={recordsRefreshTick}
                  onOpenClassChapter={handleOpenClassChapter}
                  onGoToClassStudy={() => handleSelectSection('classes')}
                />
              </Suspense>
            ) : activeSection === 'journey' ? (
              <Suspense fallback={<StageFallback />}>
                <LearnerJourneyStage
                  refreshTrigger={recordsRefreshTick}
                  onGoToClassStudy={() => handleSelectSection('classes')}
                  onGoToPractice={() => handleSelectSection('practice')}
                />
              </Suspense>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-8 min-w-0">
                  {activeSection === 'practice' && (
                    <PracticeStage
                      sums={sums}
                      config={config}
                      onCompleteSession={handleCompleteSession}
                      onStartNewSet={() => regenerateWithConfig(config)}
                      onPracticeMissed={handlePracticeMissed}
                    />
                  )}

                  {activeSection === 'history' && (
                    <Suspense fallback={<StageFallback />}>
                      <SessionLog
                        sessions={sessions}
                        onClearHistory={() => setSessions([])}
                      />
                    </Suspense>
                  )}
                </div>

                {showConfigSidebar && (
                  <div className="lg:col-span-4 min-w-0">
                    <ConfigPanel
                      config={config}
                      onChange={handleConfigChange}
                      onRegenerate={() => regenerateWithConfig(config)}
                    />
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </main>

      <footer className="no-print border-t border-slate-200 bg-white mt-12">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-4 px-6 py-4 text-xs text-slate-500">
          <span>SumCraft · NCERT Arithmetic Practice &amp; Class Study Studio</span>
          <span>Press Enter to check or advance during arithmetic practice</span>
        </div>
      </footer>
    </div>
  );
}
