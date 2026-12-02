import { BASELINE_TOPICS_BY_CLASS, CLASS_PROFILES } from '../data/classCurriculum';
import { ChapterTestRecord, CurriculumBoard, McqAttempt } from '../types/curriculum';
import { SessionSummary } from '../types/math';

const CHAPTER_RECORDS_KEY = 'sumcraft_chapter_records_v1';
const LEGACY_SESSIONS_KEY = 'sumcraft_sessions_v1';
const SHEET_CACHE_PREFIX = 'sumcraft_study_sheet_v2_';

export interface StudiedSheetMeta {
  classNumber: number;
  board: CurriculumBoard;
  topicId: string;
  topicTitle: string;
  generatedDate: string;
  pagesCount: number;
}

export function computeWeakestSubtopic(attempts: McqAttempt[], fallbackTopicTitle: string): string {
  const stats = new Map<string, { wrong: number; totalMs: number; count: number }>();
  for (const a of attempts) {
    const cur = stats.get(a.subtopic) ?? { wrong: 0, totalMs: 0, count: 0 };
    cur.wrong += a.isCorrect ? 0 : 1;
    cur.totalMs += a.timeMs;
    cur.count += 1;
    stats.set(a.subtopic, cur);
  }

  let weakest = fallbackTopicTitle;
  let highestPriority = -1;
  stats.forEach((stat, name) => {
    const priority = stat.wrong * 100 + stat.totalMs / stat.count / 1000;
    if (priority > highestPriority) {
      highestPriority = priority;
      weakest = name;
    }
  });
  return weakest;
}

function resolveTopicIdFromTitle(classNumber: number, topicTitle: string): string {
  const topics = BASELINE_TOPICS_BY_CLASS[classNumber] ?? [];
  const exact = topics.find((t) => t.title.toLowerCase() === topicTitle.toLowerCase());
  if (exact) return exact.id;
  return topicTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || `c${classNumber}-topic`;
}

function migrateLegacyClassSessions(existing: ChapterTestRecord[]): ChapterTestRecord[] {
  try {
    const raw = window.localStorage.getItem(LEGACY_SESSIONS_KEY);
    if (!raw) return existing;
    const sessions = JSON.parse(raw) as SessionSummary[];
    const existingIds = new Set(existing.map((r) => r.id));
    const migrated: ChapterTestRecord[] = [];

    for (const s of sessions) {
      if (!s.id?.startsWith('class-quiz-') || existingIds.has(s.id)) continue;
      const colonIdx = s.operationsLabel.indexOf(':');
      const classLabel = colonIdx > 0 ? s.operationsLabel.slice(0, colonIdx).trim() : 'Class 6';
      const topicTitle = colonIdx > 0 ? s.operationsLabel.slice(colonIdx + 1).trim() : s.operationsLabel;
      const classMatch = classLabel.match(/(\d+)/);
      const classNumber = classMatch ? Math.min(12, Math.max(1, Number(classMatch[1]))) : 6;
      const profile = CLASS_PROFILES.find((p) => p.classNumber === classNumber) ?? CLASS_PROFILES[5];
      const totalMarks = Math.max(1, s.totalSums);
      const marksOutOfTen =
        totalMarks === 10
          ? s.correctCount
          : Number(((s.correctCount / totalMarks) * 10).toFixed(1));

      migrated.push({
        id: s.id,
        completedAtIso: new Date().toISOString(),
        completedAtLabel: s.completedAt,
        classNumber,
        className: profile.name,
        board: (s.rangeLabel as CurriculumBoard) || 'NCERT / CBSE',
        topicId: resolveTopicIdFromTitle(classNumber, topicTitle),
        topicTitle,
        marksObtained: s.correctCount,
        totalMarks: s.totalSums,
        marksOutOfTen,
        isTenMarkerTest: s.totalSums === 10,
        precisionPercent: s.accuracyPercent,
        totalTimeMs: s.totalTimeMs,
        avgTimeSeconds: Number(((s.avgTimeMs || 0) / 1000).toFixed(1)),
        focusSubtopic: topicTitle,
        attempts: (s.attempts || []).map((a, idx) => ({
          questionId: a.sumId || `legacy-q-${idx + 1}`,
          questionNumber: idx + 1,
          subtopic: topicTitle,
          sheetPageRef: 1,
          prompt: a.expression,
          options: ['Option A', 'Option B', 'Option C', 'Option D'],
          selectedIndex: Math.max(0, Math.min(3, (a.userAnswer ?? 1) - 1)),
          correctIndex: Math.max(0, Math.min(3, a.correctAnswer - 1)),
          isCorrect: a.isCorrect,
          timeMs: a.timeMs,
          explanation: '',
          solutionSteps: [],
          speedTip: '',
        })),
      });
    }

    if (migrated.length === 0) return existing;
    const merged = [...existing, ...migrated].slice(0, 100);
    window.localStorage.setItem(CHAPTER_RECORDS_KEY, JSON.stringify(merged));
    return merged;
  } catch {
    return existing;
  }
}

export function readChapterRecords(): ChapterTestRecord[] {
  try {
    const raw = window.localStorage.getItem(CHAPTER_RECORDS_KEY);
    const parsed = raw ? (JSON.parse(raw) as ChapterTestRecord[]) : [];
    return migrateLegacyClassSessions(Array.isArray(parsed) ? parsed : []);
  } catch {
    return [];
  }
}

export function saveChapterRecord(record: ChapterTestRecord): ChapterTestRecord[] {
  const current = readChapterRecords();
  const next = [record, ...current.filter((r) => r.id !== record.id)].slice(0, 100);
  try {
    window.localStorage.setItem(CHAPTER_RECORDS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function updateChapterRecordCoaching(
  recordId: string,
  focusSubtopic: string,
  overallFeedback?: string
): void {
  const current = readChapterRecords();
  let updated = false;
  const next = current.map((r) => {
    if (r.id !== recordId) return r;
    updated = true;
    return {
      ...r,
      focusSubtopic: focusSubtopic || r.focusSubtopic,
      overallFeedback: overallFeedback ?? r.overallFeedback,
    };
  });
  if (updated) {
    try {
      window.localStorage.setItem(CHAPTER_RECORDS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }
}

export function clearChapterRecords(): void {
  try {
    window.localStorage.removeItem(CHAPTER_RECORDS_KEY);
  } catch {
    // ignore storage errors
  }
}

export function readStudiedSheets(): StudiedSheetMeta[] {
  const results: StudiedSheetMeta[] = [];
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith(SHEET_CACHE_PREFIX)) continue;
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as {
        classNumber?: number;
        board?: CurriculumBoard;
        topicId?: string;
        topicTitle?: string;
        generatedDate?: string;
        pages?: unknown[];
      };
      if (parsed.classNumber && parsed.topicId && parsed.topicTitle) {
        results.push({
          classNumber: parsed.classNumber,
          board: parsed.board ?? 'NCERT / CBSE',
          topicId: parsed.topicId,
          topicTitle: parsed.topicTitle,
          generatedDate: parsed.generatedDate ?? '',
          pagesCount: Array.isArray(parsed.pages) ? parsed.pages.length : 0,
        });
      }
    }
  } catch {
    // ignore storage read errors
  }
  return results;
}
