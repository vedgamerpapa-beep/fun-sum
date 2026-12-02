export type CurriculumBoard =
  | 'NCERT / CBSE'
  | 'Common Core (US)'
  | 'UK National Curriculum'
  | 'ICSE / Cambridge';

export interface ClassProfile {
  classNumber: number;
  name: string;
  stage: string;
  ageRange: string;
  thinkingCapability: string;
  questionFramingStyle: string;
}

export interface CurriculumTopic {
  id: string;
  title: string;
  subtitle: string;
  thinkingFocus: string;
  coreSubtopics: string[];
  bookUpdateNote: string;
  isUpdatedToday: boolean;
  difficultyBand: string;
  recommendedQuestionLimit: number;
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface SyncedClassTopics {
  classNumber: number;
  board: CurriculumBoard;
  syncedDate: string;
  updateSummary: string;
  topics: CurriculumTopic[];
  sources: GroundingSource[];
}

export interface WorkedExample {
  problem: string;
  steps: string[];
  finalAnswer: string;
}

export interface StudyPage {
  pageNumber: number;
  title: string;
  sectionTag: string;
  learningObjective: string;
  explanation: string;
  keyFormulasOrRules: string[];
  workedExample: WorkedExample;
  speedTip: string;
  quickCheckNote: string;
}

export type SheetAiProvider = 'chatgpt' | 'gemini';

export interface StudySheet {
  classNumber: number;
  className: string;
  board: CurriculumBoard;
  topicId: string;
  topicTitle: string;
  generatedDate: string;
  summaryOverview: string;
  pages: StudyPage[];
  refreshCount?: number;
  variationSeed?: string;
  provider?: SheetAiProvider;
}

export interface TopicRefreshQuota {
  used: number;
  max: number;
  monthKey: string;
  lastRefreshedAt: string | null;
}

export interface McqQuestion {
  id: string;
  questionNumber: number;
  subtopic: string;
  sheetPageRef: number;
  thinkingSkill: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  solutionSteps: string[];
  hint: string;
  speedTip: string;
}

export interface McqAttempt {
  questionId: string;
  questionNumber: number;
  subtopic: string;
  sheetPageRef: number;
  prompt: string;
  options: [string, string, string, string];
  selectedIndex: number;
  correctIndex: number;
  isCorrect: boolean;
  timeMs: number;
  explanation: string;
  solutionSteps: string[];
  speedTip: string;
}

export interface TestCoachingReport {
  overallFeedback: string;
  hints: string[];
  speedTips: string[];
  focusSubtopic: string;
  focusReason: string;
  recommendedSheetPage: number;
}

export interface SharedTestPayload {
  v: 1;
  className: string;
  board: string;
  topicTitle: string;
  date: string;
  correctCount: number;
  totalAttempted: number;
  precisionPercent: number;
  avgTimeSeconds: number;
  totalTimeSeconds: number;
  focusSubtopic: string;
  speedTips: string[];
  hints: string[];
}

export interface ChapterTestRecord {
  id: string;
  completedAtIso: string;
  completedAtLabel: string;
  classNumber: number;
  className: string;
  board: CurriculumBoard;
  topicId: string;
  topicTitle: string;
  marksObtained: number;
  totalMarks: number;
  marksOutOfTen: number;
  isTenMarkerTest: boolean;
  precisionPercent: number;
  totalTimeMs: number;
  avgTimeSeconds: number;
  focusSubtopic: string;
  overallFeedback?: string;
  attempts: McqAttempt[];
}

