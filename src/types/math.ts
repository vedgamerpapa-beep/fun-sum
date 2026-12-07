export type OperationType = 'add' | 'sub' | 'mul' | 'div' | 'missing' | 'percent';

export type DifficultyPreset = 'early' | 'primary' | 'intermediate' | 'challenge' | 'custom';

export type PresentationStyle = 'horizontal' | 'vertical';

export type AppSection = 'practice' | 'classes' | 'records' | 'journey' | 'history';

export interface GeneratorConfig {
  operations: OperationType[];
  preset: DifficultyPreset;
  classLevel: number | null; // 1..12 for grade-based difficulty, or null for general preset/custom
  minNumber: number;
  maxNumber: number;
  count: number;
  presentation: PresentationStyle;
  allowNegatives: boolean;
  threeTermSums: boolean;
  timesTableFocus: number | null; // null = all tables in range, or 2..12
  timedMode: boolean;
}

export interface VerticalLayout {
  top: string;
  operator: string;
  bottom: string;
}

export interface MathSum {
  id: string;
  operation: OperationType;
  expression: string; // e.g. "24 + 17" or "? + 12 = 29" or "25% of 80"
  hasEqualsInExpression: boolean; // true for missing-number where "= 29" is part of expression
  answer: number;
  vertical?: VerticalLayout; // available for 2-term arithmetic sums
  steps: string[];
  hint: string;
}

export interface AttemptRecord {
  sumId: string;
  expression: string;
  hasEqualsInExpression: boolean;
  userAnswer: number | null;
  correctAnswer: number;
  isCorrect: boolean;
  timeMs: number;
}

export interface SessionSummary {
  id: string;
  completedAt: string;
  completedAtIso?: string;
  classLevel?: number | null;
  operationsLabel: string;
  rangeLabel: string;
  totalSums: number;
  correctCount: number;
  accuracyPercent: number;
  totalTimeMs: number;
  avgTimeMs: number;
  attempts: AttemptRecord[];
}
