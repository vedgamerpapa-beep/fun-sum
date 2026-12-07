import { ChapterTestRecord, CurriculumBoard, StudySheet } from '../types/curriculum';
import { SessionSummary } from '../types/math';
import { readChapterRecords, readStudiedSheets } from './chapterRecords';
import { safeGetItem, safeRemoveItem, safeSetItem } from './safeStorage';

const LESSON_PROGRESS_KEY = 'sumcraft_lesson_progress_v1';
const LEGACY_SESSIONS_KEY = 'sumcraft_sessions_v1';
const RANK_OVERRIDE_KEY = 'sumcraft_rank_override_v1';

export const JOURNEY_UPDATED_EVENT = 'sumcraft-journey-updated';

export interface RankJumpOverrideState {
  active: boolean;
  targetLevel: number;
  previousLevel: number;
  previousXp: number;
}

export function readRankJumpOverride(): RankJumpOverrideState | null {
  try {
    const raw = safeGetItem(RANK_OVERRIDE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RankJumpOverrideState;
    if (parsed && parsed.active && typeof parsed.targetLevel === 'number') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export const CLASS_XP_MULTIPLIER: Record<number, number> = {
  1: 1.0,
  2: 1.2,
  3: 1.4,
  4: 1.6,
  5: 1.8,
  6: 2.0,
  7: 2.25,
  8: 2.5,
  9: 2.8,
  10: 3.1,
  11: 3.5,
  12: 4.0,
};

export function getClassXpMultiplier(classNumber?: number | null): number {
  if (!classNumber || !Number.isFinite(classNumber)) return 1.0;
  const clamped = Math.min(12, Math.max(1, Math.round(classNumber)));
  return CLASS_XP_MULTIPLIER[clamped] ?? 1.0;
}

export function inferClassFromPracticeSession(
  session: Pick<SessionSummary, 'classLevel' | 'rangeLabel'>
): number {
  if (typeof session.classLevel === 'number' && session.classLevel >= 1 && session.classLevel <= 12) {
    return Math.round(session.classLevel);
  }
  const rangeParts = (session.rangeLabel || '').split(/[–-]/);
  const maxNum = Number(rangeParts[rangeParts.length - 1]);
  if (!Number.isNaN(maxNum) && maxNum > 0) {
    if (maxNum <= 20) return 1;
    if (maxNum <= 50) return 2;
    if (maxNum <= 150) return 3;
    if (maxNum <= 250) return 4;
    if (maxNum <= 400) return 6;
    if (maxNum <= 650) return 9;
    return 11;
  }
  return 1;
}

export function calculateLessonSheetXp(
  classNumber: number,
  pagesReadCount: number
): { xpEarned: number; multiplier: number } {
  const pagesCount = Math.min(10, Math.max(1, pagesReadCount));
  const multiplier = getClassXpMultiplier(classNumber);
  const xpEarned = Math.max(1, Math.round((2 + pagesCount * 0.6) * multiplier));
  return { xpEarned, multiplier };
}

export function calculatePracticeSessionXp(
  session: Pick<SessionSummary, 'classLevel' | 'rangeLabel' | 'correctCount' | 'accuracyPercent' | 'totalSums'>
): { xpEarned: number; classNumber: number; multiplier: number } {
  const classNumber = inferClassFromPracticeSession(session);
  const multiplier = getClassXpMultiplier(classNumber);
  const accuracyBonus = session.accuracyPercent >= 80 && session.totalSums >= 5 ? 2 : 0;
  const xpEarned = Math.max(
    1,
    Math.round((1 + session.correctCount * 0.5 + accuracyBonus) * multiplier)
  );
  return { xpEarned, classNumber, multiplier };
}

export function calculateChapterTestXp(
  classNumber: number,
  marksObtained: number,
  totalMarks: number
): { xpEarned: number; multiplier: number; isMastered: boolean } {
  const safeTotal = Math.max(1, totalMarks);
  const marksOutOfTen = (marksObtained / safeTotal) * 10;
  const isMastered = marksOutOfTen >= 8;
  const multiplier = getClassXpMultiplier(classNumber);
  const masteryBonus = isMastered ? 3 : 0;
  const xpEarned = Math.max(
    1,
    Math.round((3 + marksObtained * 0.8 + masteryBonus) * multiplier)
  );
  return { xpEarned, multiplier, isMastered };
}

export interface RankTierMeta {
  tierNumber: number; // 1..11 (1-10 are 5-level bands, 11 is personal Level 50)
  rangeLabel: string;
  tierName: string;
  minLevel: number;
  maxLevel: number;
  isPersonalApex: boolean;
}

export const RANK_TIERS: readonly RankTierMeta[] = [
  { tierNumber: 1, rangeLabel: 'Levels 1–5', tierName: 'Copper Initiate Crest', minLevel: 1, maxLevel: 5, isPersonalApex: false },
  { tierNumber: 2, rangeLabel: 'Levels 6–10', tierName: 'Steel Scout Shield', minLevel: 6, maxLevel: 10, isPersonalApex: false },
  { tierNumber: 3, rangeLabel: 'Levels 11–15', tierName: 'Cobalt Striker Diamond', minLevel: 11, maxLevel: 15, isPersonalApex: false },
  { tierNumber: 4, rangeLabel: 'Levels 16–20', tierName: 'Emerald Vanguard Seal', minLevel: 16, maxLevel: 20, isPersonalApex: false },
  { tierNumber: 5, rangeLabel: 'Levels 21–25', tierName: 'Amethyst Oracle Crown', minLevel: 21, maxLevel: 25, isPersonalApex: false },
  { tierNumber: 6, rangeLabel: 'Levels 26–30', tierName: 'Crimson Sovereign Crest', minLevel: 26, maxLevel: 30, isPersonalApex: false },
  { tierNumber: 7, rangeLabel: 'Levels 31–35', tierName: 'Sapphire Titan Halo', minLevel: 31, maxLevel: 35, isPersonalApex: false },
  { tierNumber: 8, rangeLabel: 'Levels 36–40', tierName: 'Obsidian Prodigy Sigil', minLevel: 36, maxLevel: 40, isPersonalApex: false },
  { tierNumber: 9, rangeLabel: 'Levels 41–44', tierName: 'Solar Mythic Star', minLevel: 41, maxLevel: 44, isPersonalApex: false },
  { tierNumber: 10, rangeLabel: 'Level 45', tierName: 'Chrono Logician Astrolabe', minLevel: 45, maxLevel: 45, isPersonalApex: false },
  { tierNumber: 11, rangeLabel: 'Level 46', tierName: 'Transcendental Prism', minLevel: 46, maxLevel: 46, isPersonalApex: false },
  { tierNumber: 12, rangeLabel: 'Level 47', tierName: 'Cosmic Proofkeeper Aegis', minLevel: 47, maxLevel: 47, isPersonalApex: false },
  { tierNumber: 13, rangeLabel: 'Level 48', tierName: 'Omega Horizon Crown', minLevel: 48, maxLevel: 48, isPersonalApex: false },
  { tierNumber: 14, rangeLabel: 'Level 49', tierName: 'Immortal Axiom Sanctum', minLevel: 49, maxLevel: 49, isPersonalApex: false },
  { tierNumber: 15, rangeLabel: 'Level 50', tierName: 'Eternal Divine Sovereign Seal', minLevel: 50, maxLevel: 50, isPersonalApex: true },
];

export function getRankTierForLevel(level: number): RankTierMeta {
  const found = RANK_TIERS.find((t) => level >= t.minLevel && level <= t.maxLevel);
  return found ?? RANK_TIERS[0];
}

export interface LessonReadProgress {
  key: string;
  classNumber: number;
  className: string;
  board: CurriculumBoard;
  topicId: string;
  topicTitle: string;
  pagesRead: number[];
  lastStudiedIso: string;
}

export interface JourneyLevelSpec {
  level: number;
  title: string;
  minXp: number;
  xpGapFromPrevious: number;
  milestoneSummary: string;
  recommendedTarget: string;
  tier: RankTierMeta;
}

export interface JourneyLevelNode extends JourneyLevelSpec {
  status: 'completed' | 'current' | 'locked';
  nextLevelMinXp: number | null;
  progressWithinLevelPercent: number;
}

export interface JourneyXpEvent {
  id: string;
  kind: 'lesson' | 'practice' | 'chapter-test';
  classNumber: number;
  title: string;
  detail: string;
  xpEarned: number;
  timestampIso: string;
}

export interface LearnerJourneySummary {
  totalXp: number;
  isApexAchieved: boolean;
  currentLevel: JourneyLevelNode;
  nextLevel: JourneyLevelNode | null;
  xpIntoCurrentLevel: number;
  xpSpanForNextLevel: number;
  xpNeededForNextLevel: number;
  progressPercent: number;
  estimatedLessonsToNext: number;
  estimatedTestsToNext: number;
  lessonsStudiedCount: number;
  totalPagesRead: number;
  practiceSetsCount: number;
  practiceSumsSolved: number;
  chapterTestsCount: number;
  chapterPerfectOrMasteredCount: number;
  xpBreakdown: {
    lessonsXp: number;
    practiceXp: number;
    chapterTestsXp: number;
  };
  levels: JourneyLevelNode[];
  recentEvents: JourneyXpEvent[];
}

const LEVEL_TITLES: readonly string[] = [
  'Number Initiate',
  'Digit Seeker',
  'Counting Apprentice',
  'Sum Pathfinder',
  'Arithmetic Squire',
  'Pattern Scout',
  'Fraction Ranger',
  'Decimal Crafter',
  'Ratio Tactician',
  'Equation Artisan',
  'Integer Striker',
  'Mental Math Maverick',
  'Geometry Forger',
  'Logic Warden',
  'Algebraic Vanguard',
  'Theorem Hunter',
  'Prime Sentinel',
  'Vector Duelist',
  'Matrix Alchemist',
  'Calculus Voyager',
  'Polyhedron Knight',
  'Sequence Oracle',
  'Paradox Breaker',
  'Conic Architect',
  'Proof Commander',
  'Harmonic Sage',
  'Polynomial Warlord',
  'Symmetry Sovereign',
  'Tangent Phantom',
  'Axiom Champion',
  'Trigonometric Titan',
  'Probability Seer',
  'Integral Gladiator',
  'Euclidean Strategist',
  'Differential Master',
  'Gaussian Prodigy',
  'Fibonacci Luminary',
  'Hyperbolic Vanguard',
  'Eulerian Grandmaster',
  'Quantum Numerist',
  'Celestial Geometer',
  'Astral Analyst',
  'Infinite Series Lord',
  'Riemannian Mythic',
  'Chrono Logician',
  'Transcendental Savant',
  'Cosmic Proofkeeper',
  'Omega Theorist',
  'Immortal Axiom God',
  'ETERNAL DEVINE MATHEMATICIAN',
];

function getTierMilestoneSummary(level: number, title: string): { summary: string; target: string } {
  if (level <= 10) {
    return {
      summary: `${title} builds solid early momentum through multi-session study sheets and practice sets.`,
      target: `4–9 study sheets or practice sets at your class`,
    };
  }
  if (level <= 20) {
    return {
      summary: `${title} demands heavy consistent work across mid-to-upper grade chapters and 10-marker tests.`,
      target: `10–25 mid/high-grade sheets & ≥8/10 chapter tests`,
    };
  }
  if (level <= 25) {
    return {
      summary: `${title} enters the proving grounds—Levels 20–25 are extremely hard, requiring dozens of high-grade sessions per rank.`,
      target: `25–55 Class 7–12 sheets & ≥8/10 chapter tests`,
    };
  }
  if (level <= 30) {
    return {
      summary: `${title} intensifies further—Levels 25–30 multiply the workload across sustained upper-class testing.`,
      target: `55–110 Class 8–12 sheets & high-score tests`,
    };
  }
  if (level <= 40) {
    return {
      summary: `${title} sits in the grandmaster ascent where every single rank demands relentless Class 9–12 study.`,
      target: `100–190 Class 10–12 study sessions & chapter tests`,
    };
  }
  if (level < 48) {
    return {
      summary: `${title} stands in the crucible of 40–47—requiring roughly 200 upper-grade sessions or nearly 800 practice sets per rank.`,
      target: `200+ upper-grade sessions / ~800 practice tests`,
    };
  }
  if (level < 50) {
    return {
      summary: `${title} enters the 48–50 nightmare gauntlet—nearly unmatched endurance separates you from the Sovereign Seal.`,
      target: `750–1,200+ upper-grade sessions & near-perfect tests`,
    };
  }
  return {
    summary:
      'Supreme nightmare pinnacle of mathematical endurance—unlocked after conquering the brutal 49→50 leap for the Eternal Divine Sovereign Seal and Golden Journey Header.',
    target: '1,200+ top-grade sessions on the final 49→50 ascent',
  };
}

export const JOURNEY_LEVELS: JourneyLevelSpec[] = (() => {
  const levels: JourneyLevelSpec[] = [];
  const gaps: number[] = [0];
  let cumulativeXp = 0;

  for (let i = 0; i < LEVEL_TITLES.length; i++) {
    const level = i + 1;
    const title = LEVEL_TITLES[i];
    let gap = 0;
    if (level > 1) {
      if (level <= 15) {
        const k = level - 2;
        const raw = 35 * Math.pow(1.145, k);
        gap = raw < 100 ? Math.max(35, Math.round(raw)) : Math.round(raw / 5) * 5;
      } else {
        // Starting at Level 15->16: +80, then +140, then +210, then accelerating steeply
        const m = level - 15;
        let delta: number;
        if (m === 1) delta = 80;
        else if (m === 2) delta = 140;
        else if (m === 3) delta = 210;
        else {
          const t = m - 3;
          const rawDelta = 210 * Math.pow(1.04, t) * (1 + Math.pow(t / 18, 2));
          delta = Math.round(rawDelta / 10) * 10;
        }
        if (level >= 46 && level <= 48) delta = Math.round((delta * 1.25) / 25) * 25;
        if (level === 49) delta = Math.round((delta * 3.0) / 25) * 25;
        if (level === 50) delta = Math.round((delta * 5.2) / 25) * 25;
        gap = gaps[gaps.length - 1] + delta;
      }
      gaps.push(gap);
      cumulativeXp += gap;
    }
    const meta = getTierMilestoneSummary(level, title);
    levels.push({
      level,
      title,
      minXp: cumulativeXp,
      xpGapFromPrevious: gap,
      milestoneSummary: meta.summary,
      recommendedTarget: meta.target,
      tier: getRankTierForLevel(level),
    });
  }

  return levels;
})();

export function readLessonProgress(): LessonReadProgress[] {
  try {
    const raw = safeGetItem(LESSON_PROGRESS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LessonReadProgress[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function notifyJourneyUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(JOURNEY_UPDATED_EVENT));
  }
}

export function recordLessonPageRead(sheet: StudySheet, pageNumber: number): void {
  const key = `c${sheet.classNumber}__${sheet.board}__${sheet.topicId}`;
  const current = readLessonProgress();
  const existing = current.find((item) => item.key === key);
  const nowIso = new Date().toISOString();

  let next: LessonReadProgress[];
  if (existing) {
    const pageSet = new Set(existing.pagesRead);
    if (pageNumber >= 1 && pageNumber <= 10) {
      pageSet.add(pageNumber);
    }
    const updated: LessonReadProgress = {
      ...existing,
      topicTitle: sheet.topicTitle || existing.topicTitle,
      className: sheet.className || existing.className,
      pagesRead: Array.from(pageSet).sort((a, b) => a - b),
      lastStudiedIso: nowIso,
    };
    next = [updated, ...current.filter((item) => item.key !== key)].slice(0, 120);
  } else {
    const pagesRead = pageNumber >= 1 && pageNumber <= 10 ? [pageNumber] : [1];
    const created: LessonReadProgress = {
      key,
      classNumber: sheet.classNumber,
      className: sheet.className,
      board: sheet.board,
      topicId: sheet.topicId,
      topicTitle: sheet.topicTitle,
      pagesRead,
      lastStudiedIso: nowIso,
    };
    next = [created, ...current].slice(0, 120);
  }

  try {
    safeSetItem(LESSON_PROGRESS_KEY, JSON.stringify(next));
    notifyJourneyUpdated();
  } catch {
    // ignore storage errors
  }
}

function readPracticeSessions(): SessionSummary[] {
  try {
    const raw = safeGetItem(LEGACY_SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SessionSummary[];
    if (!Array.isArray(parsed)) return [];
    // Exclude class-quiz-* since those are scored in ChapterTestRecord to avoid double-counting
    return parsed.filter((s) => !s.id?.startsWith('class-quiz-'));
  } catch {
    return [];
  }
}

export function computeLearnerJourney(): LearnerJourneySummary {
  const trackedLessons = readLessonProgress();
  const cachedSheets = readStudiedSheets();
  const chapterRecords: ChapterTestRecord[] = readChapterRecords();
  const practiceSessions = readPracticeSessions();

  // Merge tracked lessons with any cached sheets so prior study sheets still count cleanly
  const lessonMap = new Map<string, LessonReadProgress>();
  for (const item of trackedLessons) {
    lessonMap.set(`c${item.classNumber}__${item.topicId}`, item);
  }
  for (const sheet of cachedSheets) {
    const shortKey = `c${sheet.classNumber}__${sheet.topicId}`;
    if (!lessonMap.has(shortKey)) {
      lessonMap.set(shortKey, {
        key: shortKey,
        classNumber: sheet.classNumber,
        className: `Class ${sheet.classNumber}`,
        board: sheet.board,
        topicId: sheet.topicId,
        topicTitle: sheet.topicTitle,
        pagesRead: Array.from({ length: Math.min(10, Math.max(1, sheet.pagesCount)) }, (_, i) => i + 1),
        lastStudiedIso: sheet.generatedDate
          ? `${sheet.generatedDate}T12:00:00.000Z`
          : new Date().toISOString(),
      });
    }
  }

  const mergedLessons = Array.from(lessonMap.values());
  let lessonsXp = 0;
  let totalPagesRead = 0;
  const events: JourneyXpEvent[] = [];

  for (const lesson of mergedLessons) {
    const pagesCount = Math.min(10, Math.max(1, lesson.pagesRead.length));
    totalPagesRead += pagesCount;
    const { xpEarned: earned, multiplier } = calculateLessonSheetXp(lesson.classNumber, pagesCount);
    lessonsXp += earned;
    events.push({
      id: `lesson-${lesson.key}`,
      kind: 'lesson',
      classNumber: lesson.classNumber,
      title: `${lesson.className}: ${lesson.topicTitle}`,
      detail: `${pagesCount}/10 pages · Class ${lesson.classNumber} (${multiplier}× XP)`,
      xpEarned: earned,
      timestampIso: lesson.lastStudiedIso,
    });
  }

  let practiceXp = 0;
  let practiceSumsSolved = 0;
  for (const session of practiceSessions) {
    practiceSumsSolved += session.correctCount;
    const { xpEarned: earned, classNumber: inferredClass, multiplier } =
      calculatePracticeSessionXp(session);
    practiceXp += earned;
    events.push({
      id: `practice-${session.id}`,
      kind: 'practice',
      classNumber: inferredClass,
      title: `Practice Set · ${session.operationsLabel}`,
      detail: `${session.correctCount}/${session.totalSums} correct (${session.accuracyPercent}%) · Class ${inferredClass} (${multiplier}× XP)`,
      xpEarned: earned,
      timestampIso: session.completedAtIso || new Date().toISOString(),
    });
  }

  let chapterTestsXp = 0;
  let chapterPerfectOrMasteredCount = 0;
  for (const record of chapterRecords) {
    const { xpEarned: earned, multiplier, isMastered } = calculateChapterTestXp(
      record.classNumber,
      record.marksObtained,
      record.totalMarks
    );
    if (isMastered) chapterPerfectOrMasteredCount += 1;
    chapterTestsXp += earned;
    events.push({
      id: `test-${record.id}`,
      kind: 'chapter-test',
      classNumber: record.classNumber,
      title: `${record.className} Test · ${record.topicTitle}`,
      detail: `Scored ${record.marksObtained}/${record.totalMarks} (${record.precisionPercent}%) · Class ${record.classNumber} (${multiplier}× XP)`,
      xpEarned: earned,
      timestampIso: record.completedAtIso,
    });
  }

  const naturalTotalXp = lessonsXp + practiceXp + chapterTestsXp;
  const rankOverride = readRankJumpOverride();
  const apexMinXp = JOURNEY_LEVELS[JOURNEY_LEVELS.length - 1]?.minXp ?? naturalTotalXp;
  const totalXp =
    rankOverride?.active && rankOverride.targetLevel === 50
      ? Math.max(naturalTotalXp, apexMinXp)
      : naturalTotalXp;

  let currentIdx = 0;
  for (let i = 0; i < JOURNEY_LEVELS.length; i++) {
    if (totalXp >= JOURNEY_LEVELS[i].minXp) {
      currentIdx = i;
    }
  }

  const levels: JourneyLevelNode[] = JOURNEY_LEVELS.map((spec, idx) => {
    const nextSpec = JOURNEY_LEVELS[idx + 1] ?? null;
    const status: JourneyLevelNode['status'] =
      idx < currentIdx ? 'completed' : idx === currentIdx ? 'current' : 'locked';

    let progressWithinLevelPercent = 0;
    if (status === 'completed') {
      progressWithinLevelPercent = 100;
    } else if (status === 'current') {
      if (!nextSpec) {
        progressWithinLevelPercent = 100;
      } else {
        const span = Math.max(1, nextSpec.minXp - spec.minXp);
        progressWithinLevelPercent = Math.min(
          100,
          Math.max(0, Math.round(((totalXp - spec.minXp) / span) * 100))
        );
      }
    }

    return {
      ...spec,
      status,
      nextLevelMinXp: nextSpec ? nextSpec.minXp : null,
      progressWithinLevelPercent,
    };
  });

  const currentLevel = levels[currentIdx];
  const nextLevel = levels[currentIdx + 1] ?? null;
  const isApexAchieved = currentLevel.level === 50;

  const xpIntoCurrentLevel = totalXp - currentLevel.minXp;
  const xpSpanForNextLevel = nextLevel ? nextLevel.minXp - currentLevel.minXp : 0;
  const xpNeededForNextLevel = nextLevel ? Math.max(0, nextLevel.minXp - totalXp) : 0;
  const progressPercent = nextLevel
    ? Math.min(100, Math.max(0, Math.round((xpIntoCurrentLevel / xpSpanForNextLevel) * 100)))
    : 100;

  // Estimate remaining Class 6-avg lessons (~16 XP) & 10-marker tests (~28 XP)
  const estimatedLessonsToNext =
    xpNeededForNextLevel > 0 ? Math.max(1, Math.ceil(xpNeededForNextLevel / 16)) : 0;
  const estimatedTestsToNext =
    xpNeededForNextLevel > 0 ? Math.max(1, Math.ceil(xpNeededForNextLevel / 28)) : 0;

  events.sort((a, b) => b.timestampIso.localeCompare(a.timestampIso));

  return {
    totalXp,
    isApexAchieved,
    currentLevel,
    nextLevel,
    xpIntoCurrentLevel,
    xpSpanForNextLevel,
    xpNeededForNextLevel,
    progressPercent,
    estimatedLessonsToNext,
    estimatedTestsToNext,
    lessonsStudiedCount: mergedLessons.length,
    totalPagesRead,
    practiceSetsCount: practiceSessions.length,
    practiceSumsSolved,
    chapterTestsCount: chapterRecords.length,
    chapterPerfectOrMasteredCount,
    xpBreakdown: {
      lessonsXp,
      practiceXp,
      chapterTestsXp,
    },
    levels,
    recentEvents: events.slice(0, 100),
  };
}

export function isApexLevelReached(): boolean {
  const apexSpec = JOURNEY_LEVELS[JOURNEY_LEVELS.length - 1];
  if (!apexSpec) return false;
  return computeLearnerJourney().totalXp >= apexSpec.minXp;
}

export function activateApexRankJump(): {
  previousLevel: number;
  newLevel: number;
  title: string;
} {
  const existing = readRankJumpOverride();
  const current = computeLearnerJourney();
  const previousLevel = existing?.active ? existing.previousLevel : current.currentLevel.level;
  const previousXp = existing?.active ? existing.previousXp : current.totalXp;

  const state: RankJumpOverrideState = {
    active: true,
    targetLevel: 50,
    previousLevel,
    previousXp,
  };
  safeSetItem(RANK_OVERRIDE_KEY, JSON.stringify(state));
  notifyJourneyUpdated();

  const apexSpec = JOURNEY_LEVELS[JOURNEY_LEVELS.length - 1];
  return {
    previousLevel,
    newLevel: 50,
    title: apexSpec?.title ?? 'ETERNAL DEVINE MATHEMATICIAN',
  };
}

export function restorePreviousRankFromJump(): {
  restoredLevel: number;
  restoredTitle: string;
  wasActive: boolean;
} {
  const existing = readRankJumpOverride();
  safeRemoveItem(RANK_OVERRIDE_KEY);
  notifyJourneyUpdated();

  const restored = computeLearnerJourney();
  return {
    restoredLevel: restored.currentLevel.level,
    restoredTitle: restored.currentLevel.title,
    wasActive: Boolean(existing?.active),
  };
}
