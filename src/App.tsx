import { useCallback, useEffect, useState } from 'react';
import { ChapterRecordsStage } from './components/ChapterRecordsStage';
import { ClassChapterTarget, ClassStudyStage } from './components/ClassStudyStage';
import { ConfigPanel } from './components/ConfigPanel';
import { Header } from './components/Header';
import { PracticeStage } from './components/PracticeStage';
import { SessionLog } from './components/SessionLog';
import { SharedReportView } from './components/SharedReportView';
import { StepGuideStage } from './components/StepGuideStage';
import { decodeSharedPayload } from './components/TestSummaryStage';
import { WorksheetStage } from './components/WorksheetStage';
import { CurriculumBoard, SharedTestPayload } from './types/curriculum';
import { AppSection, GeneratorConfig, MathSum, SessionSummary } from './types/math';
import { generateSumsBatch } from './utils/mathGenerator';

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
      const raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SessionSummary[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions.slice(0, 25)));
    } catch {
      // Ignore storage quota issues
    }
  }, [sessions]);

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

  const handleConfigChange = (next: GeneratorConfig) => {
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
  };

  const handleCompleteSession = (summary: SessionSummary) => {
    setSessions((prev) => [summary, ...prev]);
  };

  const handlePracticeMissed = (missedSums: MathSum[]) => {
    setSums(missedSums);
    setActiveSection('practice');
  };

  const handleHeaderNewSet = () => {
    setSharedReport(null);
    regenerateWithConfig(config);
    if (
      activeSection === 'history' ||
      activeSection === 'classes' ||
      activeSection === 'records'
    ) {
      setActiveSection('practice');
    }
  };

  const handleDismissSharedReport = () => {
    setSharedReport(null);
    if (window.location.hash.startsWith('#report=')) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    setActiveSection('classes');
  };

  const handleSelectSection = (section: AppSection) => {
    setSharedReport(null);
    setActiveSection(section);
  };

  const handleOpenClassChapter = (
    classNumber: number,
    board: CurriculumBoard,
    topicId?: string,
    topicTitle?: string
  ) => {
    setClassChapterTarget({
      classNumber,
      board,
      topicId,
      topicTitle,
      nonce: Date.now(),
    });
    setSharedReport(null);
    setActiveSection('classes');
  };

  const showConfigSidebar = activeSection !== 'classes' && activeSection !== 'records';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Header
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        onGenerateNewSet={handleHeaderNewSet}
      />

      <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {sharedReport ? (
          <SharedReportView
            report={sharedReport}
            onDismiss={handleDismissSharedReport}
          />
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
                      : 'Maths Sums Generator'}
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  {activeSection === 'classes'
                    ? 'Pick your class, read its 10-page core topic sheet updated daily, and test your speed.'
                    : activeSection === 'records'
                      ? 'Overview of past chapters studied so far and marks obtained in each end-of-chapter 10-marker test.'
                      : 'Practice arithmetic interactively with worked steps or print clean classroom worksheets.'}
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
                  onClick={() => handleSelectSection('worksheet')}
                  className={`min-h-[36px] rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 ${
                    activeSection === 'worksheet'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Printable Worksheet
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
              </div>
            </div>

            {activeSection === 'classes' ? (
              <ClassStudyStage
                onRecordSession={handleCompleteSession}
                initialSelection={classChapterTarget}
                onNavigateToRecords={() => handleSelectSection('records')}
                onRecordsUpdated={() => setRecordsRefreshTick((t) => t + 1)}
              />
            ) : activeSection === 'records' ? (
              <ChapterRecordsStage
                refreshTrigger={recordsRefreshTick}
                onOpenClassChapter={handleOpenClassChapter}
                onGoToClassStudy={() => handleSelectSection('classes')}
              />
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

                  {activeSection === 'worksheet' && (
                    <WorksheetStage
                      sums={sums}
                      config={config}
                      onConfigChange={handleConfigChange}
                      onRegenerate={() => regenerateWithConfig(config)}
                    />
                  )}

                  {activeSection === 'guide' && <StepGuideStage sums={sums} />}

                  {activeSection === 'history' && (
                    <SessionLog
                      sessions={sessions}
                      onClearHistory={() => setSessions([])}
                    />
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
          <span>SumCraft · Arithmetic Practice, Class Study & Worksheet Studio</span>
          <span>Press Enter to check or advance during arithmetic practice</span>
        </div>
      </footer>
    </div>
  );
}
