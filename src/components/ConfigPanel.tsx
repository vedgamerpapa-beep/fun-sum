import {
  DifficultyPreset,
  GeneratorConfig,
  OperationType,
  PresentationStyle,
} from '../types/math';
import {
  applyClassDifficultyToConfig,
  CLASS_DIFFICULTY_PROFILES,
  OPERATION_META,
  PRESET_RANGES,
} from '../utils/mathGenerator';

interface ConfigPanelProps {
  config: GeneratorConfig;
  onChange: (next: GeneratorConfig) => void;
  onRegenerate: () => void;
}

const OPERATIONS_ORDER: OperationType[] = ['add', 'sub', 'mul', 'div', 'missing', 'percent'];
const PRESET_KEYS: Exclude<DifficultyPreset, 'custom'>[] = [
  'early',
  'primary',
  'intermediate',
  'challenge',
];
const CLASS_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const COUNT_OPTIONS = [5, 10, 15, 20, 30, 40];
const TIMES_TABLES = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export function ConfigPanel({ config, onChange, onRegenerate }: ConfigPanelProps) {
  const toggleOperation = (op: OperationType) => {
    const exists = config.operations.includes(op);
    if (exists && config.operations.length === 1) {
      return; // Always keep at least one active operation
    }
    const nextOps = exists
      ? config.operations.filter((item) => item !== op)
      : [...config.operations, op];
    onChange({ ...config, operations: nextOps });
  };

  const applyPreset = (preset: Exclude<DifficultyPreset, 'custom'>) => {
    const range = PRESET_RANGES[preset];
    onChange({
      ...config,
      classLevel: null,
      preset,
      minNumber: range.min,
      maxNumber: range.max,
    });
  };

  const selectClassDifficulty = (classNum: number | null) => {
    onChange(applyClassDifficultyToConfig(config, classNum));
  };

  const handleMinChange = (value: number) => {
    const clamped = Math.max(0, Math.min(value, config.maxNumber - 1));
    onChange({
      ...config,
      preset: 'custom',
      minNumber: clamped,
    });
  };

  const handleMaxChange = (value: number) => {
    const clamped = Math.max(config.minNumber + 1, Math.min(value, 1000));
    onChange({
      ...config,
      preset: 'custom',
      maxNumber: clamped,
    });
  };

  const showTimesTableFocus =
    config.operations.includes('mul') || config.operations.includes('div');
  const activeClassProfile =
    config.classLevel !== null ? CLASS_DIFFICULTY_PROFILES[config.classLevel] : null;

  return (
    <aside
      aria-label="Sum generator controls"
      className="no-print rounded-xl border border-[#f0e2e3] bg-white p-6"
    >
      <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Generator Settings</h2>
          <p className="text-xs text-slate-500 mt-0.5">Customize class difficulty, range, and layout</p>
        </div>
        <button
          type="button"
          onClick={onRegenerate}
          className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 transition-colors duration-150 hover:bg-slate-100 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          Apply & Refresh
        </button>
      </div>

      {/* Operations */}
      <div className="pt-5">
        <div className="flex items-baseline justify-between mb-2.5">
          <span className="text-sm font-semibold text-slate-800">Operations</span>
          <span className="text-xs text-slate-500 tabular-nums">
            {config.operations.length} selected
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {OPERATIONS_ORDER.map((op) => {
            const meta = OPERATION_META[op];
            const isSelected = config.operations.includes(op);
            return (
              <button
                key={op}
                type="button"
                aria-pressed={isSelected}
                onClick={() => toggleOperation(op)}
                className={`flex items-center gap-2.5 min-h-[42px] rounded-lg border px-3 py-2 text-left text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                  isSelected
                    ? 'border-blue-600 bg-blue-50 text-blue-800'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`inline-flex h-6 w-6 items-center justify-center rounded font-mono text-sm font-semibold ${
                    isSelected ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {meta.symbol}
                </span>
                <span className="truncate">{meta.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Difficulty Presets */}
      <div className="mt-5 pt-5 border-t border-slate-200">
        <div className="flex items-baseline justify-between mb-2.5">
          <span className="text-sm font-semibold text-slate-800">Difficulty Level</span>
          <span className="text-xs text-slate-500">
            {config.preset === 'custom' ? 'Custom Range' : PRESET_RANGES[config.preset].description}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {PRESET_KEYS.map((key) => {
            const isActive = config.classLevel === null && config.preset === key;
            const borderOverride = key === 'primary' ? 'border-[#fc1515]' : '';
            const bgOverride = key === 'challenge' ? 'bg-[#ffffff]' : '';
            return (
              <button
                key={key}
                type="button"
                onClick={() => applyPreset(key)}
                className={`min-h-[40px] rounded-lg border px-3 py-2 text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                  isActive
                    ? `${borderOverride || 'border-blue-600'} ${bgOverride || 'bg-blue-600'} text-white`
                    : `${borderOverride || 'border-slate-200'} ${bgOverride || 'bg-white'} text-slate-700 hover:bg-slate-50`
                }`}
              >
                {PRESET_RANGES[key].label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Grade / Class Difficulty Selector (1 to 12) */}
      <section
        aria-label="Class difficulty selector"
        className="mt-5 pt-5 border-t border-slate-200"
      >
        <div className="flex items-baseline justify-between gap-2 mb-2">
          <label htmlFor="class-difficulty-select" className="text-sm font-semibold text-slate-800">
            Class Difficulty (1–12)
          </label>
          {config.classLevel !== null && (
            <button
              type="button"
              onClick={() => selectClassDifficulty(null)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              Clear Class
            </button>
          )}
        </div>

        <select
          id="class-difficulty-select"
          value={config.classLevel ?? ''}
          onChange={(e) =>
            selectClassDifficulty(e.target.value === '' ? null : Number(e.target.value))
          }
          className="mb-2.5 w-full min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none"
        >
          <option value="">General Preset (No Specific Class)</option>
          {CLASS_NUMBERS.map((num) => {
            const p = CLASS_DIFFICULTY_PROFILES[num];
            return (
              <option key={num} value={num}>
                Class {num} ({p.stage}) — {p.description}
              </option>
            );
          })}
        </select>

        <div className="grid grid-cols-6 gap-1.5">
          {CLASS_NUMBERS.map((num) => {
            const isSelected = config.classLevel === num;
            return (
              <button
                key={num}
                type="button"
                onClick={() => selectClassDifficulty(num)}
                title={`Class ${num}: ${CLASS_DIFFICULTY_PROFILES[num].description}`}
                className={`min-h-[36px] rounded-md border text-xs font-mono font-semibold tabular-nums transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                  isSelected
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                C{num}
              </button>
            );
          })}
        </div>

        {activeClassProfile && (
          <p className="mt-2 text-xs text-slate-600 leading-snug">
            <strong className="text-slate-900">
              {activeClassProfile.label} · {activeClassProfile.stage}:
            </strong>{' '}
            {activeClassProfile.description}
          </p>
        )}
      </section>

      {/* Explicit Number Range Sliders */}
      <div className="mt-5 pt-5 border-t border-slate-200 space-y-4">
        <div>
          <div className="flex items-center justify-between text-xs font-medium text-slate-700 mb-1.5">
            <label htmlFor="min-operand-range">Minimum Number</label>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {config.minNumber}
            </span>
          </div>
          <input
            id="min-operand-range"
            type="range"
            min={0}
            max={200}
            value={config.minNumber}
            onChange={(e) => handleMinChange(Number(e.target.value))}
            className="w-full accent-blue-600 cursor-pointer"
          />
        </div>

        <div>
          <div className="flex items-center justify-between text-xs font-medium text-slate-700 mb-1.5">
            <label htmlFor="max-operand-range">Maximum Number</label>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {config.maxNumber}
            </span>
          </div>
          <input
            id="max-operand-range"
            type="range"
            min={5}
            max={1000}
            step={5}
            value={config.maxNumber}
            onChange={(e) => handleMaxChange(Number(e.target.value))}
            className="w-full accent-blue-600 cursor-pointer"
          />
        </div>
      </div>

      {/* Times Table Focus when Multiply/Divide is enabled */}
      {showTimesTableFocus && (
        <div className="mt-5 pt-5 border-t border-slate-200">
          <div className="flex items-center justify-between mb-2">
            <label htmlFor="times-table-select" className="text-sm font-semibold text-slate-800">
              Times Table Focus
            </label>
            <span className="text-xs text-slate-500">
              {config.timesTableFocus ? `${config.timesTableFocus}× table` : 'All mixed'}
            </span>
          </div>
          <select
            id="times-table-select"
            value={config.timesTableFocus ?? ''}
            onChange={(e) =>
              onChange({
                ...config,
                timesTableFocus: e.target.value === '' ? null : Number(e.target.value),
              })
            }
            className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            <option value="">All tables in range</option>
            {TIMES_TABLES.map((num) => (
              <option key={num} value={num}>
                Focus on {num}× table
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Sum Count & Layout */}
      <div className="mt-5 pt-5 border-t border-slate-200 space-y-4">
        <div>
          <div className="flex items-baseline justify-between mb-2">
            <span className="text-sm font-semibold text-slate-800">Number of Sums</span>
            <span className="text-xs font-mono text-slate-500 tabular-nums">{config.count} sums</span>
          </div>
          <div className="grid grid-cols-6 gap-1.5">
            {COUNT_OPTIONS.map((num) => {
              const isSelected = config.count === num;
              return (
                <button
                  key={num}
                  type="button"
                  onClick={() => onChange({ ...config, count: num })}
                  className={`min-h-[38px] rounded-md border text-xs font-mono font-semibold tabular-nums transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                    isSelected
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {num}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <span className="block text-sm font-semibold text-slate-800 mb-2">Sum Format</span>
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
            {(['horizontal', 'vertical'] as PresentationStyle[]).map((style) => {
              const isSelected = config.presentation === style;
              return (
                <button
                  key={style}
                  type="button"
                  onClick={() => onChange({ ...config, presentation: style })}
                  className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-semibold capitalize transition-colors duration-150 whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {style === 'horizontal' ? 'Horizontal' : 'Vertical Column'}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Additional Toggles */}
      <div className="mt-5 pt-5 border-t border-slate-200 space-y-3">
        <label className="flex items-center justify-between gap-3 cursor-pointer">
          <span className="text-sm text-slate-700">Allow negative answers</span>
          <input
            type="checkbox"
            checked={config.allowNegatives}
            onChange={(e) => onChange({ ...config, allowNegatives: e.target.checked })}
            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
          />
        </label>

        <label className="flex items-center justify-between gap-3 cursor-pointer">
          <span className="text-sm text-slate-700">Three-term expressions</span>
          <input
            type="checkbox"
            checked={config.threeTermSums}
            onChange={(e) => onChange({ ...config, threeTermSums: e.target.checked })}
            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
          />
        </label>

        <label className="flex items-center justify-between gap-3 cursor-pointer">
          <span className="text-sm text-slate-700">Timed practice stopwatch</span>
          <input
            type="checkbox"
            checked={config.timedMode}
            onChange={(e) => onChange({ ...config, timedMode: e.target.checked })}
            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
          />
        </label>
      </div>
    </aside>
  );
}
