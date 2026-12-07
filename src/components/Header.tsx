import { AppSection } from '../types/math';
import { JourneyNavIcon } from './RankEmblem';

interface HeaderProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  onGenerateNewSet: () => void;
  isApexAchieved?: boolean;
}

const NAV_ITEMS: { id: AppSection; label: string }[] = [
  { id: 'practice', label: 'Practice' },
  { id: 'classes', label: 'Class Study' },
  { id: 'records', label: 'Chapter Records' },
  { id: 'journey', label: 'Journey' },
  { id: 'history', label: 'Session Log' },
];

export function Header({
  activeSection,
  onSelectSection,
  onGenerateNewSet,
  isApexAchieved = false,
}: HeaderProps) {
  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-8 px-6 py-3.5">
        <button
          type="button"
          onClick={() => onSelectSection('practice')}
          className="text-left text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600"
        >
          SumCraft
        </button>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            const isJourney = item.id === 'journey';
            const showGoldenJourney = isJourney && isApexAchieved;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                title={
                  showGoldenJourney
                    ? 'Level 50 Reached: ETERNAL DEVINE MATHEMATICIAN'
                    : undefined
                }
                className={`relative inline-flex items-center gap-1.5 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 ${
                  showGoldenJourney
                    ? `rounded-lg border-2 border-amber-400 bg-gradient-to-r from-amber-50 via-yellow-50 to-amber-50 px-2.5 py-1 text-amber-900 font-semibold ring-2 ring-amber-300/60 shadow-xs hover:border-amber-500`
                    : `py-1 ${
                        isActive
                          ? 'text-blue-700'
                          : 'text-slate-600 hover:text-slate-900'
                      }`
                }`}
              >
                {isJourney && (
                  <span
                    className={
                      showGoldenJourney
                        ? 'inline-flex items-center justify-center rounded-full ring-1 ring-amber-500'
                        : 'inline-flex items-center justify-center'
                    }
                  >
                    <JourneyNavIcon isApexAchieved={isApexAchieved} className="h-4 w-4" />
                  </span>
                )}
                {item.label}
                {isActive && !showGoldenJourney && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[15px] h-0.5 bg-blue-600"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onGenerateNewSet}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-blue-700 active:bg-blue-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            New Set
          </button>
        </div>
      </div>

      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden items-center gap-1.5 overflow-x-auto border-t border-slate-100 px-4 py-2 text-xs font-medium"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeSection === item.id;
          const isJourney = item.id === 'journey';
          const showGoldenJourney = isJourney && isApexAchieved;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-md transition-colors whitespace-nowrap shrink-0 ${
                item.id === 'classes' ? 'border-[#6c4563] ' : ''
              }${
                showGoldenJourney
                  ? 'border-2 border-amber-400 bg-amber-50 text-amber-900 font-semibold ring-1 ring-amber-300'
                  : isActive
                    ? 'bg-blue-50 text-blue-700 font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isJourney && (
                <JourneyNavIcon isApexAchieved={isApexAchieved} className="h-3.5 w-3.5" />
              )}
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
