import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Calculator,
  CheckCircle2,
  Crown,
  Lock,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  CLASS_XP_MULTIPLIER,
  computeLearnerJourney,
  JourneyLevelNode,
  LearnerJourneySummary,
  RANK_TIERS,
} from '../utils/learnerJourney';
import { RankEmblem } from './RankEmblem';

interface LearnerJourneyStageProps {
  refreshTrigger: number;
  onGoToClassStudy: () => void;
  onGoToPractice: () => void;
}

type LevelRangeTab = '1-10' | '11-20' | '21-30' | '31-40' | '41-50' | 'all';

const RANGE_TABS: { id: LevelRangeTab; label: string; min: number; max: number }[] = [
  { id: '1-10', label: 'L1–10', min: 1, max: 10 },
  { id: '11-20', label: 'L11–20', min: 11, max: 20 },
  { id: '21-30', label: 'L21–30', min: 21, max: 30 },
  { id: '31-40', label: 'L31–40', min: 31, max: 40 },
  { id: '41-50', label: 'L41–50', min: 41, max: 50 },
  { id: 'all', label: 'All 50', min: 1, max: 50 },
];

function getBracketForLevel(level: number): LevelRangeTab {
  if (level <= 10) return '1-10';
  if (level <= 20) return '11-20';
  if (level <= 30) return '21-30';
  if (level <= 40) return '31-40';
  return '41-50';
}

function formatEventDate(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Recent';
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  } catch {
    return 'Recent';
  }
}

function formatCompactXp(xp: number): string {
  if (xp === 0) return '0';
  if (xp >= 1000) {
    const k = xp / 1000;
    return Number.isInteger(k) ? `${k}k` : `${k.toFixed(1)}k`;
  }
  return String(xp);
}

export function LearnerJourneyStage({
  refreshTrigger,
  onGoToClassStudy,
  onGoToPractice,
}: LearnerJourneyStageProps) {
  const [journey, setJourney] = useState<LearnerJourneySummary>(() => computeLearnerJourney());
  const [selectedLevelNum, setSelectedLevelNum] = useState<number>(() => journey.currentLevel.level);
  const [activeRange, setActiveRange] = useState<LevelRangeTab>(() =>
    getBracketForLevel(journey.currentLevel.level)
  );

  useEffect(() => {
    if (refreshTrigger === 0) return;
    const updated = computeLearnerJourney();
    setJourney(updated);
    setSelectedLevelNum(updated.currentLevel.level);
    setActiveRange(getBracketForLevel(updated.currentLevel.level));
  }, [refreshTrigger]);

  const inspectedLevel: JourneyLevelNode = useMemo(() => {
    return (
      journey.levels.find((lvl) => lvl.level === selectedLevelNum) ?? journey.currentLevel
    );
  }, [journey, selectedLevelNum]);

  const visibleLevels = useMemo(() => {
    const tab = RANGE_TABS.find((t) => t.id === activeRange);
    if (!tab || tab.id === 'all') return journey.levels;
    return journey.levels.filter((lvl) => lvl.level >= tab.min && lvl.level <= tab.max);
  }, [journey.levels, activeRange]);

  const handleSelectLevel = (levelNum: number) => {
    setSelectedLevelNum(levelNum);
    if (activeRange !== 'all') {
      setActiveRange(getBracketForLevel(levelNum));
    }
  };

  // Exponential contrast metrics from actual level data
  const curveHighlights = useMemo(() => {
    const lvl10 = journey.levels[9];
    const lvl20 = journey.levels[19];
    const lvl25 = journey.levels[24];
    const lvl30 = journey.levels[29];
    const lvl41 = journey.levels[40];
    const lvl45 = journey.levels[44];
    const lvl48 = journey.levels[47];
    const lvl49 = journey.levels[48];
    const lvl50 = journey.levels[49];
    return {
      xp1To10: lvl10?.minXp ?? 0,
      xp10To20: (lvl20?.minXp ?? 0) - (lvl10?.minXp ?? 0),
      xp20To25: (lvl25?.minXp ?? 0) - (lvl20?.minXp ?? 0),
      xp25To30: (lvl30?.minXp ?? 0) - (lvl25?.minXp ?? 0),
      gap40To41: lvl41?.xpGapFromPrevious ?? 0,
      xp45To48: (lvl48?.minXp ?? 0) - (lvl45?.minXp ?? 0),
      gap48To49: lvl49?.xpGapFromPrevious ?? 0,
      gap49To50: lvl50?.xpGapFromPrevious ?? 0,
    };
  }, [journey.levels]);

  // SVG Escalating Exponential XP Curve geometry for Levels 1..50
  const svgChart = useMemo(() => {
    const width = 760;
    const height = 228;
    const padLeft = 56;
    const padRight = 28;
    const padTop = 24;
    const padBottom = 36;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;
    const highestMinXp = journey.levels[journey.levels.length - 1]?.minXp ?? 400000;
    const step =
      highestMinXp > 300000
        ? 80000
        : highestMinXp > 200000
          ? 40000
          : highestMinXp > 20000
            ? 4000
            : 2000;
    const maxXp = Math.max(1000, Math.ceil(highestMinXp / step) * step);
    const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(maxXp * f));

    const points = journey.levels.map((lvl, idx) => {
      const x = padLeft + (idx / Math.max(1, journey.levels.length - 1)) * plotW;
      const y = padTop + plotH - (lvl.minXp / maxXp) * plotH;
      return { ...lvl, x, y };
    });

    const polylinePoints = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const areaPath =
      `M ${points[0].x.toFixed(1)},${(padTop + plotH).toFixed(1)} ` +
      points.map((p) => `L ${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ') +
      ` L ${points[points.length - 1].x.toFixed(1)},${(padTop + plotH).toFixed(1)} Z`;

    const curIdx = journey.currentLevel.level - 1;
    const curPt = points[curIdx];
    const nextPt = points[curIdx + 1];
    let learnerX = curPt.x;
    let learnerY = curPt.y;
    if (nextPt && journey.xpSpanForNextLevel > 0) {
      const ratio = Math.min(1, Math.max(0, journey.xpIntoCurrentLevel / journey.xpSpanForNextLevel));
      learnerX = curPt.x + (nextPt.x - curPt.x) * ratio;
      learnerY = curPt.y + (nextPt.y - curPt.y) * ratio;
    }

    return {
      width,
      height,
      padLeft,
      padRight,
      padTop,
      padBottom,
      plotH,
      maxXp,
      ticks,
      points,
      polylinePoints,
      areaPath,
      learnerX,
      learnerY,
    };
  }, [journey]);

  const apexLevel = journey.levels[journey.levels.length - 1];
  const classMultiplierEntries = Object.entries(CLASS_XP_MULTIPLIER).map(([cls, mult]) => ({
    classNum: Number(cls),
    mult,
  }));

  return (
    <section aria-label="Learner journey through experience levels" className="space-y-6">
      {/* Special Level 50 Ascended Interface OR Standard Hero Summary */}
      {journey.isApexAchieved ? (
        <div className="rounded-xl border-2 border-amber-400 bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-950 p-6 text-amber-50 ring-2 ring-amber-400/25 shadow-md">
          <div className="flex flex-wrap items-center justify-between gap-6 border-b border-amber-500/30 pb-6">
            <div className="flex items-center gap-5 min-w-0">
              <div className="rounded-2xl border-2 border-amber-400/80 bg-slate-900/90 p-2.5 shadow-inner shrink-0">
                <RankEmblem level={50} size="xl" />
              </div>
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-amber-300 uppercase">
                  <Sparkles className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                  Ascension Complete · Golden Journey Unlocked
                </div>
                <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-amber-100">
                  {journey.currentLevel.title}
                </h2>
                <p className="mt-1.5 text-sm text-amber-200/85 max-w-2xl">
                  You have conquered all 50 exponential ranks and claimed the personal Eternal Divine Sovereign Seal. Your Journey icon is now permanently outlined in gold.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onGoToClassStudy}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-amber-400/60 bg-slate-900/80 px-4 py-2 text-xs font-semibold text-amber-100 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <BookOpen className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                Study a Lesson
              </button>
              <button
                type="button"
                onClick={onGoToPractice}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
              >
                <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
                Practice Mastery
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 pt-5">
            <div>
              <div className="text-xs font-medium text-amber-300/80">Apex Rank</div>
              <div className="mt-1 font-mono text-2xl font-bold text-amber-100 tabular-nums">
                Level 50 / 50
              </div>
              <div className="mt-0.5 text-xs font-medium text-amber-300">
                Personal Sovereign Seal
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-amber-300/80">Total Experience</div>
              <div className="mt-1 font-mono text-2xl font-bold text-amber-100 tabular-nums">
                {journey.totalXp.toLocaleString()} XP
              </div>
              <div className="mt-0.5 text-xs text-amber-200/75">All 50 tiers mastered</div>
            </div>

            <div>
              <div className="text-xs font-medium text-amber-300/80">Lessons Studied</div>
              <div className="mt-1 font-mono text-2xl font-bold text-amber-100 tabular-nums">
                {journey.lessonsStudiedCount}
              </div>
              <div className="mt-0.5 text-xs text-amber-200/75 tabular-nums">
                {journey.totalPagesRead} study pages read · +{journey.xpBreakdown.lessonsXp} XP
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-amber-300/80">Tests &amp; Practice</div>
              <div className="mt-1 font-mono text-2xl font-bold text-amber-100 tabular-nums">
                {journey.chapterTestsCount + journey.practiceSetsCount}
              </div>
              <div className="mt-0.5 text-xs text-amber-200/75 tabular-nums">
                {journey.chapterTestsCount} chapter tests · {journey.practiceSetsCount} practice sets
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
            <div className="flex items-start gap-4 min-w-0">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2 shrink-0">
                <RankEmblem level={journey.currentLevel.level} size="lg" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-medium text-slate-500">
                  Level {journey.currentLevel.level} of {journey.levels.length} ·{' '}
                  <span className="font-semibold text-slate-800">{journey.currentLevel.title}</span> ·{' '}
                  <span>{journey.currentLevel.tier.tierName}</span>
                </div>
                <h2 className="mt-1 text-2xl font-bold text-slate-900 text-balance">
                  Learner Journey &amp; Exponential Ranks
                </h2>
                <p className="mt-1 text-sm text-slate-600 max-w-2xl">
                  Every tier from Levels 1–10 and 10–20 carries heavy exponential growth before escalating steeply through Levels 40–50. Reach Level 50 to unlock its personal Sovereign Seal, a special Ascension interface, and the golden-outlined Journey header icon.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onGoToClassStudy}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                Study a Lesson
              </button>
              <button
                type="button"
                onClick={onGoToPractice}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
              >
                <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
                Solve Practice Test
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Active Level Progress Bar */}
          <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="font-semibold text-slate-900">
                {journey.nextLevel
                  ? `Progress to Level ${journey.nextLevel.level}: ${journey.nextLevel.title}`
                  : `Apex Mastery Unlocked · Level ${journey.currentLevel.level}`}
              </div>
              <div className="font-mono font-semibold text-slate-700 tabular-nums">
                {journey.nextLevel
                  ? `${journey.xpIntoCurrentLevel.toLocaleString()} / ${journey.xpSpanForNextLevel.toLocaleString()} XP in this level (${journey.progressPercent}%)`
                  : `${journey.totalXp.toLocaleString()} XP total`}
              </div>
            </div>

            <div
              className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-200"
              role="progressbar"
              aria-valuenow={journey.progressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Progress toward next learner level"
            >
              <div
                className="h-full rounded-full bg-blue-600 transition-transform duration-300 origin-left"
                style={{ transform: `scaleX(${journey.progressPercent / 100})` }}
              />
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              {journey.nextLevel ? (
                <>
                  <span>
                    <strong className="font-mono text-slate-900 tabular-nums">
                      {journey.xpNeededForNextLevel.toLocaleString()} XP
                    </strong>{' '}
                    more needed for Level {journey.nextLevel.level} (requires{' '}
                    <span className="font-mono tabular-nums">
                      +{journey.nextLevel.xpGapFromPrevious.toLocaleString()} XP
                    </span>{' '}
                    above Level {journey.currentLevel.level})
                  </span>
                  <span className="font-medium text-blue-700 tabular-nums">
                    Est. {journey.estimatedLessonsToNext}{' '}
                    {journey.estimatedLessonsToNext === 1 ? 'lesson' : 'lessons'} or{' '}
                    {journey.estimatedTestsToNext}{' '}
                    {journey.estimatedTestsToNext === 1 ? 'chapter test' : 'chapter tests'} (at Class 6 avg)
                  </span>
                </>
              ) : (
                <span>
                  All {journey.levels.length} experience tiers unlocked.
                </span>
              )}
            </div>
          </div>

          {/* 4-Column Quantitative Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 pt-5">
            <div>
              <div className="text-xs font-medium text-slate-500">Current Level</div>
              <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                Level {journey.currentLevel.level}
              </div>
              <div className="mt-0.5 text-xs font-medium text-blue-700 truncate">
                {journey.currentLevel.title}
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-500">Total Experience</div>
              <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {journey.totalXp.toLocaleString()} XP
              </div>
              <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
                {journey.nextLevel
                  ? `Next tier at ${journey.nextLevel.minXp.toLocaleString()} XP`
                  : 'Maximum tier reached'}
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-500">Lessons Studied</div>
              <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {journey.lessonsStudiedCount}
              </div>
              <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
                {journey.totalPagesRead} study pages read · +{journey.xpBreakdown.lessonsXp} XP
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-500">Tests &amp; Practice</div>
              <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {journey.chapterTestsCount + journey.practiceSetsCount}
              </div>
              <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
                {journey.chapterTestsCount} chapter tests · {journey.practiceSetsCount} practice sets
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5-Level Emblem Showcase Strip + Level 50 Personal Seal */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              Rank Emblems (Tier Milestones + Individual Emblems for Ranks 45–50)
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Crests upgrade through 5-level milestones up to 44, then Ranks 45, 46, 47, 48, 49, and 50 each unlock their own distinct emblem.
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {RANK_TIERS.map((tier) => {
            const isUnlocked = journey.currentLevel.level >= tier.minLevel;
            const isCurrentTier =
              journey.currentLevel.level >= tier.minLevel &&
              journey.currentLevel.level <= tier.maxLevel;
            const isSelectedTier =
              inspectedLevel.level >= tier.minLevel &&
              inspectedLevel.level <= tier.maxLevel;

            return (
              <button
                key={tier.tierNumber}
                type="button"
                onClick={() => handleSelectLevel(tier.minLevel)}
                className={`flex flex-col items-center text-center rounded-lg border p-3 transition-colors ${
                  tier.isPersonalApex
                    ? isUnlocked
                      ? 'col-span-2 sm:col-span-2 lg:col-span-2 border-2 border-amber-400 bg-gradient-to-br from-slate-950 to-indigo-950 text-amber-100'
                      : 'col-span-2 sm:col-span-2 lg:col-span-2 border-2 border-amber-300 bg-amber-50/60 text-slate-900 hover:border-amber-400'
                    : isSelectedTier
                      ? 'border-blue-600 bg-blue-50/50'
                      : isCurrentTier
                        ? 'border-blue-300 bg-blue-50/25'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <RankEmblem
                  level={tier.minLevel}
                  size={tier.isPersonalApex ? 'lg' : 'md'}
                  locked={!isUnlocked && !tier.isPersonalApex}
                />
                <div
                  className={`mt-2 font-mono text-[11px] font-semibold ${
                    tier.isPersonalApex && isUnlocked
                      ? 'text-amber-300'
                      : tier.isPersonalApex
                        ? 'text-amber-800'
                        : 'text-slate-500'
                  }`}
                >
                  {tier.rangeLabel}
                </div>
                <div
                  className={`mt-0.5 text-xs font-bold leading-tight ${
                    tier.isPersonalApex && isUnlocked ? 'text-amber-50' : 'text-slate-900'
                  }`}
                >
                  {tier.isPersonalApex ? 'ETERNAL DEVINE MATHEMATICIAN' : tier.tierName}
                </div>
                <div
                  className={`mt-1 text-[10px] font-medium ${
                    tier.isPersonalApex && isUnlocked
                      ? 'text-amber-300'
                      : isCurrentTier
                        ? 'text-blue-700'
                        : isUnlocked
                          ? 'text-emerald-700'
                          : 'text-slate-400'
                  }`}
                >
                  {isCurrentTier ? 'Active Tier' : isUnlocked ? 'Unlocked' : 'Locked'}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Escalating Exponential Curve + Interactive 50-Level Path */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left/Top: Mathematical Progression Curve & Level Nodes */}
        <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Exponential Experience Curve (Levels 1–{journey.levels.length})
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Steep climb through 20–30, ~200 sessions / ~800 practice sets per rank in 40–50, and a nightmare +{curveHighlights.gap49To50.toLocaleString()} XP leap from 49→50.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleSelectLevel(apexLevel.level)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50/70 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100/70 transition-colors"
            >
              <Crown className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
              Inspect L50: {apexLevel.title}
            </button>
          </div>

          {/* Clean SVG Coordinate Progression Curve */}
          <div className="mt-4 overflow-x-auto">
            <svg
              viewBox={`0 0 ${svgChart.width} ${svgChart.height}`}
              className="w-full min-w-[540px] h-auto"
              role="img"
              aria-label={`Exponential learner journey experience curve from Level 1 to Level ${journey.levels.length}`}
            >
              {/* Horizontal Grid Lines */}
              {svgChart.ticks.map((tick) => {
                const y =
                  svgChart.padTop + svgChart.plotH - (tick / svgChart.maxXp) * svgChart.plotH;
                return (
                  <g key={tick}>
                    <line
                      x1={svgChart.padLeft}
                      y1={y}
                      x2={svgChart.width - svgChart.padRight}
                      y2={y}
                      stroke="#E2E8F0"
                      strokeDasharray={tick === 0 ? undefined : '3 3'}
                    />
                    <text
                      x={svgChart.padLeft - 8}
                      y={y + 4}
                      textAnchor="end"
                      fontSize="10"
                      fontFamily="IBM Plex Mono, monospace"
                      fill="#64748B"
                    >
                      {formatCompactXp(tick)}
                    </text>
                  </g>
                );
              })}

              {/* Shaded Curve Fill */}
              <path d={svgChart.areaPath} fill="#EFF6FF" />

              {/* Curve Line */}
              <polyline
                fill="none"
                stroke="#94A3B8"
                strokeWidth="2"
                points={svgChart.polylinePoints}
              />

              {/* Completed Segment Highlight */}
              {svgChart.points.slice(0, journey.currentLevel.level).length > 1 && (
                <polyline
                  fill="none"
                  stroke="#2563EB"
                  strokeWidth="2.5"
                  points={svgChart.points
                    .slice(0, journey.currentLevel.level)
                    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
                    .join(' ')}
                />
              )}

              {/* 50 Level Milestone Nodes */}
              {svgChart.points.map((pt) => {
                const isSelected = pt.level === inspectedLevel.level;
                const isMajorTick = pt.level === 1 || pt.level % 10 === 0;
                const nearMajorTick =
                  pt.level !== 1 &&
                  pt.level % 10 !== 0 &&
                  [1, 10, 20, 30, 40, 50].some((m) => Math.abs(m - pt.level) <= 2);
                const showAxisLabel = isMajorTick || (isSelected && !nearMajorTick);

                const fill =
                  pt.status === 'completed'
                    ? '#059669'
                    : pt.status === 'current'
                      ? '#2563EB'
                      : pt.level === 50
                        ? '#F59E0B'
                        : '#FFFFFF';
                const stroke =
                  pt.status === 'completed'
                    ? '#059669'
                    : pt.status === 'current'
                      ? '#1D4ED8'
                      : pt.level === 50
                        ? '#D97706'
                        : '#94A3B8';

                return (
                  <g
                    key={pt.level}
                    className="cursor-pointer"
                    onClick={() => handleSelectLevel(pt.level)}
                  >
                    <circle cx={pt.x} cy={pt.y} r={8} fill="transparent" />
                    {isSelected && (
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={9}
                        fill="none"
                        stroke="#2563EB"
                        strokeWidth="1.5"
                        strokeOpacity="0.45"
                      />
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isSelected ? 5.5 : isMajorTick ? 3.8 : 2.3}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={isSelected || isMajorTick ? '1.75' : '1.25'}
                    />
                    {showAxisLabel && (
                      <text
                        x={pt.x}
                        y={svgChart.height - 10}
                        textAnchor="middle"
                        fontSize="11"
                        fontFamily="IBM Plex Mono, monospace"
                        fontWeight={isSelected ? '700' : '500'}
                        fill={isSelected ? '#1D4ED8' : '#64748B'}
                      >
                        L{pt.level}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Current Exact Learner Position Marker */}
              <circle
                cx={svgChart.learnerX}
                cy={svgChart.learnerY}
                r={5.5}
                fill="#2563EB"
                stroke="#FFFFFF"
                strokeWidth="2"
              />
            </svg>
          </div>

          {/* Range Filter Tabs for 50 Levels */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter level tiers">
              {RANGE_TABS.map((tab) => {
                const isActive = activeRange === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveRange(tab.id)}
                    className={`rounded-md px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
                      isActive
                        ? 'bg-slate-900 text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
              <TrendingUp className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
              Showing {visibleLevels.length} of {journey.levels.length} ranks
            </span>
          </div>

          {/* Filtered Level Selector Grid */}
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {visibleLevels.map((lvl) => {
              const isSelected = lvl.level === inspectedLevel.level;
              const isApex = lvl.level === 50;
              return (
                <button
                  key={lvl.level}
                  type="button"
                  onClick={() => handleSelectLevel(lvl.level)}
                  className={`flex items-start justify-between gap-3 rounded-lg border p-3.5 text-left transition-colors ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/50'
                      : isApex
                        ? 'border-amber-300 bg-amber-50/40 hover:border-amber-400'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <RankEmblem
                      level={lvl.level}
                      size="sm"
                      locked={lvl.status === 'locked' && !isApex}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          Level {lvl.level}
                        </span>
                        <span className="text-slate-300">·</span>
                        {lvl.status === 'completed' ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Reached
                          </span>
                        ) : lvl.status === 'current' ? (
                          <span className="font-semibold text-blue-700">Active Level</span>
                        ) : isApex ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                            <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                            Apex Seal
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-slate-500">
                            <Lock className="h-3 w-3" aria-hidden="true" />
                            Locked
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-sm font-bold text-slate-900 truncate">
                        {lvl.title}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 truncate">
                        {lvl.tier.tierName}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                      {lvl.minXp.toLocaleString()} XP
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                      {lvl.xpGapFromPrevious > 0
                        ? `+${lvl.xpGapFromPrevious.toLocaleString()} gap`
                        : 'Start'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Inspected Level Requirements + Exponential XP Formula + Class Scaling */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-start gap-3.5">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-1.5 shrink-0">
                <RankEmblem
                  level={inspectedLevel.level}
                  size="lg"
                  locked={inspectedLevel.status === 'locked' && inspectedLevel.level !== 50}
                />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-medium text-slate-500">
                  Selected Rank · Level {inspectedLevel.level} of {journey.levels.length}
                </div>
                <h3 className="mt-0.5 text-lg font-bold text-slate-900 leading-snug">
                  {inspectedLevel.title}
                </h3>
                <div className="mt-0.5 text-xs font-medium text-blue-700">
                  {inspectedLevel.tier.tierName} ({inspectedLevel.tier.rangeLabel})
                </div>
              </div>
            </div>

            <p className="mt-3 text-xs text-slate-600 leading-relaxed">
              {inspectedLevel.milestoneSummary}
            </p>

            <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Experience Required</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {inspectedLevel.minXp.toLocaleString()} XP
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">
                  Step Up From Level {Math.max(1, inspectedLevel.level - 1)}
                </span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {inspectedLevel.xpGapFromPrevious > 0
                    ? `+${inspectedLevel.xpGapFromPrevious.toLocaleString()} XP`
                    : 'Base Level'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Your Distance</span>
                <span className="font-mono font-semibold text-blue-700 tabular-nums">
                  {journey.totalXp >= inspectedLevel.minXp
                    ? 'Unlocked'
                    : `${(inspectedLevel.minXp - journey.totalXp).toLocaleString()} XP to go`}
                </span>
              </div>
            </div>

            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-700">
              <strong className="text-slate-900">Typical Workload:</strong>{' '}
              {inspectedLevel.recommendedTarget}
            </div>
          </div>

          {/* Exponential Climb Proof */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-bold text-slate-900">Exponential Climb Scaling</h3>
            <p className="mt-1 text-xs text-slate-500">
              Ranks 20–25 and 25–30 grow sharply harder, Ranks 40–50 require hundreds of sessions per level, and 48→50 is the ultimate gauntlet.
            </p>
            <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Levels 1 → 10</span>
                <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                  {curveHighlights.xp1To10.toLocaleString()} XP
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Levels 10 → 20</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  +{curveHighlights.xp10To20.toLocaleString()} XP
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Levels 20 → 25 (Very Hard)</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  +{curveHighlights.xp20To25.toLocaleString()} XP
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Levels 25 → 30 (Brutal)</span>
                <span className="font-mono font-semibold text-blue-700 tabular-nums">
                  +{curveHighlights.xp25To30.toLocaleString()} XP
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Level 40 → 41 (1 rank)</span>
                <span className="font-mono font-semibold text-indigo-700 tabular-nums">
                  +{curveHighlights.gap40To41.toLocaleString()} XP
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Levels 45 → 48 (3 ranks)</span>
                <span className="font-mono font-semibold text-amber-700 tabular-nums">
                  +{curveHighlights.xp45To48.toLocaleString()} XP
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Level 48 → 49 (Nightmare)</span>
                <span className="font-mono font-semibold text-rose-700 tabular-nums">
                  +{curveHighlights.gap48To49.toLocaleString()} XP
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">Level 49 → 50 (Apex Leap)</span>
                <span className="font-mono font-semibold text-rose-800 tabular-nums">
                  +{curveHighlights.gap49To50.toLocaleString()} XP
                </span>
              </div>
            </div>
          </div>

          {/* How Experience Is Earned + Proportional Class Multiplier */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-bold text-slate-900">How Experience (XP) Grows</h3>
            <p className="mt-1 text-xs text-slate-500">
              Each session yields modest base XP so the journey spans many lessons and tests, multiplied proportionally from 1× (Class 1) to 4× (Class 12).
            </p>

            <div className="mt-4 space-y-3 text-xs border-t border-slate-100 pt-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold text-slate-900">10-Page Study Sheet</div>
                  <div className="text-slate-500">(2 + 0.6/page) × Class Multiplier</div>
                </div>
                <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                  8–32 XP
                </span>
              </div>

              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold text-slate-900">Practice Sum Set</div>
                  <div className="text-slate-500">(1 + 0.5/correct + 2 if ≥80%) × Class</div>
                </div>
                <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                  +3–32 XP
                </span>
              </div>

              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold text-slate-900">End-of-Chapter Test</div>
                  <div className="text-slate-500">(3 + 0.8/mark + 3 if ≥8/10) × Class</div>
                </div>
                <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                  14–56 XP
                </span>
              </div>
            </div>

            {/* Class 1-12 XP Multiplier Grid */}
            <div className="mt-4 border-t border-slate-100 pt-3">
              <div className="text-xs font-semibold text-slate-800 mb-2">
                Class 1–12 XP Multipliers
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {classMultiplierEntries.map(({ classNum, mult }) => (
                  <div
                    key={classNum}
                    className="rounded border border-slate-200 bg-slate-50/70 px-2 py-1 text-center"
                  >
                    <div className="text-[10px] font-medium text-slate-500">C{classNum}</div>
                    <div className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                      {mult}×
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-4 border-t border-slate-100 pt-3 space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-slate-600">
                <span>Earned from Lessons</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {journey.xpBreakdown.lessonsXp.toLocaleString()} XP
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>Earned from Practice Sets</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {journey.xpBreakdown.practiceXp.toLocaleString()} XP
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>Earned from Chapter Tests</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {journey.xpBreakdown.chapterTestsXp.toLocaleString()} XP
                </span>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Recent Experience Activity Ledger */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">
              Recent Experience Log ({journey.recentEvents.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Real study sheets, practice sessions, and chapter tests weighted by grade level.
            </p>
          </div>
        </div>

        {journey.recentEvents.length === 0 ? (
          <div className="p-8 text-center">
            <Award className="mx-auto h-7 w-7 text-slate-400" aria-hidden="true" />
            <h4 className="mt-2.5 text-base font-semibold text-slate-900">
              Ready to Start Level 1
            </h4>
            <p className="mt-1 text-xs text-slate-600 max-w-md mx-auto">
              Open a 10-page lesson in Class Study or complete a practice set to begin climbing all 50 exponential ranks toward ETERNAL DEVINE MATHEMATICIAN.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {journey.recentEvents.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 hover:bg-slate-50/70"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-slate-500">
                    {ev.kind === 'lesson'
                      ? 'Lesson Studied'
                      : ev.kind === 'chapter-test'
                        ? 'Chapter Test'
                        : 'Practice Set'}{' '}
                    · {formatEventDate(ev.timestampIso)}
                  </div>
                  <div className="mt-0.5 text-sm font-semibold text-slate-900 truncate">
                    {ev.title}
                  </div>
                  <div className="text-xs text-slate-600">{ev.detail}</div>
                </div>

                <div className="font-mono text-sm font-semibold text-emerald-700 tabular-nums shrink-0">
                  +{ev.xpEarned} XP
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
