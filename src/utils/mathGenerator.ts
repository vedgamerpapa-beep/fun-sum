import { DifficultyPreset, GeneratorConfig, MathSum, OperationType } from '../types/math';

export interface ClassDifficultyProfile {
  classNumber: number;
  label: string;
  stage: string;
  description: string;
  min: number;
  max: number;
  operations: OperationType[];
  allowNegatives: boolean;
  threeTermSums: boolean;
  preset: DifficultyPreset;
}

export const CLASS_DIFFICULTY_PROFILES: Record<number, ClassDifficultyProfile> = {
  1: {
    classNumber: 1,
    label: 'Class 1',
    stage: 'Foundational',
    description: 'Numbers 1–20 · Basic add & subtract',
    min: 1,
    max: 20,
    operations: ['add', 'sub'],
    allowNegatives: false,
    threeTermSums: false,
    preset: 'early',
  },
  2: {
    classNumber: 2,
    label: 'Class 2',
    stage: 'Foundational',
    description: 'Numbers 2–99 · 2-digit regrouping & early tables',
    min: 2,
    max: 99,
    operations: ['add', 'sub', 'mul'],
    allowNegatives: false,
    threeTermSums: false,
    preset: 'primary',
  },
  3: {
    classNumber: 3,
    label: 'Class 3',
    stage: 'Preparatory',
    description: 'Numbers 2–150 · Tables, sharing division & 3-digit sums',
    min: 2,
    max: 150,
    operations: ['add', 'sub', 'mul', 'div'],
    allowNegatives: false,
    threeTermSums: false,
    preset: 'primary',
  },
  4: {
    classNumber: 4,
    label: 'Class 4',
    stage: 'Preparatory',
    description: 'Numbers 5–250 · Multi-digit ops & missing numbers',
    min: 5,
    max: 250,
    operations: ['add', 'sub', 'mul', 'div', 'missing'],
    allowNegatives: false,
    threeTermSums: false,
    preset: 'intermediate',
  },
  5: {
    classNumber: 5,
    label: 'Class 5',
    stage: 'Preparatory',
    description: 'Numbers 10–400 · All ops, missing values & percentages',
    min: 10,
    max: 400,
    operations: ['add', 'sub', 'mul', 'div', 'missing', 'percent'],
    allowNegatives: false,
    threeTermSums: false,
    preset: 'intermediate',
  },
  6: {
    classNumber: 6,
    label: 'Class 6',
    stage: 'Middle Stage',
    description: 'Integers (negatives enabled), ratios & missing terms',
    min: 10,
    max: 300,
    operations: ['add', 'sub', 'mul', 'div', 'missing', 'percent'],
    allowNegatives: true,
    threeTermSums: false,
    preset: 'intermediate',
  },
  7: {
    classNumber: 7,
    label: 'Class 7',
    stage: 'Middle Stage',
    description: 'Directed 3-term expressions, linear equations & %',
    min: 12,
    max: 400,
    operations: ['add', 'sub', 'mul', 'div', 'missing', 'percent'],
    allowNegatives: true,
    threeTermSums: true,
    preset: 'intermediate',
  },
  8: {
    classNumber: 8,
    label: 'Class 8',
    stage: 'Middle Stage',
    description: 'Order of operations, variation & algebraic equations',
    min: 15,
    max: 500,
    operations: ['mul', 'div', 'missing', 'percent', 'add', 'sub'],
    allowNegatives: true,
    threeTermSums: true,
    preset: 'challenge',
  },
  9: {
    classNumber: 9,
    label: 'Class 9',
    stage: 'Secondary',
    description: '2-step linear unknowns, signed products & percentages',
    min: 20,
    max: 650,
    operations: ['mul', 'div', 'missing', 'percent', 'sub'],
    allowNegatives: true,
    threeTermSums: true,
    preset: 'challenge',
  },
  10: {
    classNumber: 10,
    label: 'Class 10',
    stage: 'Secondary',
    description: 'Board-prep multi-step equations, roots & compound %',
    min: 25,
    max: 800,
    operations: ['mul', 'div', 'missing', 'percent'],
    allowNegatives: true,
    threeTermSums: true,
    preset: 'challenge',
  },
  11: {
    classNumber: 11,
    label: 'Class 11',
    stage: 'Senior Secondary',
    description: 'High-speed mental algebra, sequence sums & % scaling',
    min: 30,
    max: 900,
    operations: ['mul', 'div', 'missing', 'percent'],
    allowNegatives: true,
    threeTermSums: true,
    preset: 'challenge',
  },
  12: {
    classNumber: 12,
    label: 'Class 12',
    stage: 'Senior Secondary',
    description: 'Advanced multi-step arithmetic, matrices/determinants prep',
    min: 40,
    max: 1000,
    operations: ['mul', 'div', 'missing', 'percent'],
    allowNegatives: true,
    threeTermSums: true,
    preset: 'challenge',
  },
};

export function applyClassDifficultyToConfig(
  current: GeneratorConfig,
  classNumber: number | null
): GeneratorConfig {
  if (classNumber === null) {
    return {
      ...current,
      classLevel: null,
    };
  }
  const profile = CLASS_DIFFICULTY_PROFILES[classNumber] ?? CLASS_DIFFICULTY_PROFILES[5];
  return {
    ...current,
    classLevel: profile.classNumber,
    preset: profile.preset,
    minNumber: profile.min,
    maxNumber: profile.max,
    operations: [...profile.operations],
    allowNegatives: profile.allowNegatives,
    threeTermSums: profile.threeTermSums,
    timesTableFocus: null,
  };
}

export const PRESET_RANGES: Record<
  Exclude<DifficultyPreset, 'custom'>,
  { label: string; description: string; min: number; max: number }
> = {
  early: {
    label: 'Early Years',
    description: 'Numbers 1 to 12',
    min: 1,
    max: 12,
  },
  primary: {
    label: 'Primary',
    description: 'Numbers 2 to 50',
    min: 2,
    max: 50,
  },
  intermediate: {
    label: 'Intermediate',
    description: 'Numbers 10 to 150',
    min: 10,
    max: 150,
  },
  challenge: {
    label: 'Challenge',
    description: 'Numbers 25 to 500',
    min: 25,
    max: 500,
  },
};

export const OPERATION_META: Record<
  OperationType,
  { symbol: string; label: string; shortLabel: string }
> = {
  add: { symbol: '+', label: 'Addition', shortLabel: 'Add' },
  sub: { symbol: '−', label: 'Subtraction', shortLabel: 'Subtract' },
  mul: { symbol: '×', label: 'Multiplication', shortLabel: 'Multiply' },
  div: { symbol: '÷', label: 'Division', shortLabel: 'Divide' },
  missing: { symbol: '?', label: 'Missing Number', shortLabel: 'Missing' },
  percent: { symbol: '%', label: 'Percentages', shortLabel: 'Percent' },
};

function randInt(min: number, max: number): number {
  const low = Math.ceil(Math.min(min, max));
  const high = Math.floor(Math.max(min, max));
  return Math.floor(Math.random() * (high - low + 1)) + low;
}

function makeId(index: number): string {
  return `sum-${Date.now().toString(36)}-${index}-${Math.random().toString(36).slice(2, 6)}`;
}

function buildAdditionSteps(a: number, b: number): string[] {
  const answer = a + b;
  if (a < 10 && b < 10) {
    return [`Start at ${a} and count up ${b} steps to reach ${answer}.`];
  }
  const aTens = Math.floor(a / 10) * 10;
  const aOnes = a % 10;
  const bTens = Math.floor(b / 10) * 10;
  const bOnes = b % 10;

  if (aTens > 0 && bTens > 0) {
    const tensSum = aTens + bTens;
    const onesSum = aOnes + bOnes;
    return [
      `Split into tens and ones: (${aTens} + ${bTens}) + (${aOnes} + ${bOnes}).`,
      `Add the tens: ${aTens} + ${bTens} = ${tensSum}.`,
      `Add the ones: ${aOnes} + ${bOnes} = ${onesSum}.`,
      `Combine both parts: ${tensSum} + ${onesSum} = ${answer}.`,
    ];
  }
  return [`Add ${a} and ${b} together to get ${answer}.`];
}

function buildSubtractionSteps(a: number, b: number): string[] {
  const answer = a - b;
  if (a < 20 && b < 10 && a >= b) {
    return [`Start at ${a} and count back ${b} steps to reach ${answer}.`];
  }
  if (a < b) {
    return [
      `Since ${b} is larger than ${a}, the result is negative.`,
      `Find the difference: ${b} − ${a} = ${b - a}, then apply the minus sign: −${b - a}.`,
    ];
  }
  const bTens = Math.floor(b / 10) * 10;
  const bOnes = b % 10;
  if (bTens > 0 && bOnes > 0) {
    const afterTens = a - bTens;
    return [
      `Break ${b} into ${bTens} + ${bOnes}.`,
      `Subtract the tens first: ${a} − ${bTens} = ${afterTens}.`,
      `Subtract the remaining ones: ${afterTens} − ${bOnes} = ${answer}.`,
    ];
  }
  return [`Take ${b} away from ${a} to leave ${answer}.`];
}

function buildMultiplicationSteps(a: number, b: number): string[] {
  const answer = a * b;
  if (a <= 12 && b <= 12) {
    return [
      `Think of ${a} groups of ${b} (or ${b} groups of ${a}).`,
      `${a} × ${b} = ${answer}.`,
    ];
  }
  const big = Math.max(a, b);
  const small = Math.min(a, b);
  const bigTens = Math.floor(big / 10) * 10;
  const bigOnes = big % 10;
  if (bigTens > 0 && bigOnes > 0) {
    return [
      `Split ${big} into ${bigTens} + ${bigOnes}.`,
      `Multiply each part by ${small}: (${bigTens} × ${small}) + (${bigOnes} × ${small}).`,
      `${bigTens * small} + ${bigOnes * small} = ${answer}.`,
    ];
  }
  return [`Multiply ${a} by ${b} to get ${answer}.`];
}

function buildDivisionSteps(dividend: number, divisor: number, quotient: number): string[] {
  return [
    `Ask: what number multiplied by ${divisor} equals ${dividend}?`,
    `Since ${divisor} × ${quotient} = ${dividend}, the quotient is ${quotient}.`,
  ];
}

function generateTwoTermArithmetic(
  op: 'add' | 'sub' | 'mul' | 'div',
  config: GeneratorConfig,
  index: number
): MathSum {
  const min = Math.max(0, Math.min(config.minNumber, config.maxNumber));
  const max = Math.max(min + 1, config.maxNumber);

  if (op === 'add') {
    const a = randInt(min, max);
    const b = randInt(min, max);
    return {
      id: makeId(index),
      operation: 'add',
      expression: `${a} + ${b}`,
      hasEqualsInExpression: false,
      answer: a + b,
      vertical: { top: String(a), operator: '+', bottom: String(b) },
      steps: buildAdditionSteps(a, b),
      hint: 'Combine tens first, then ones.',
    };
  }

  if (op === 'sub') {
    let a = randInt(min, max);
    let b = randInt(min, max);
    if (!config.allowNegatives && a < b) {
      [a, b] = [b, a];
    }
    return {
      id: makeId(index),
      operation: 'sub',
      expression: `${a} − ${b}`,
      hasEqualsInExpression: false,
      answer: a - b,
      vertical: { top: String(a), operator: '−', bottom: String(b) },
      steps: buildSubtractionSteps(a, b),
      hint: config.allowNegatives
        ? 'Subtract step by step; watch the sign if the second number is larger.'
        : 'Subtract the tens first, then the ones.',
    };
  }

  if (op === 'mul') {
    const classLvl = config.classLevel ?? 4;
    const mulCap =
      classLvl <= 2
        ? Math.min(max, 10)
        : classLvl <= 4
          ? Math.min(max, 15)
          : classLvl <= 7
            ? Math.min(max, 25)
            : Math.min(max, 45);
    const mulMin = Math.max(1, Math.min(min, mulCap));
    const a =
      config.timesTableFocus !== null
        ? config.timesTableFocus
        : randInt(mulMin, Math.max(mulMin, mulCap));
    const secondCap = classLvl <= 2 ? 10 : classLvl <= 5 ? 12 : classLvl <= 8 ? 18 : 25;
    const b = randInt(Math.max(1, Math.min(min, 12)), Math.max(10, Math.min(max, secondCap)));
    const [left, right] = Math.random() < 0.5 ? [a, b] : [b, a];
    return {
      id: makeId(index),
      operation: 'mul',
      expression: `${left} × ${right}`,
      hasEqualsInExpression: false,
      answer: left * right,
      vertical: { top: String(left), operator: '×', bottom: String(right) },
      steps: buildMultiplicationSteps(left, right),
      hint: 'Split two-digit numbers into tens and ones before multiplying.',
    };
  }

  // Division: construct clean exact integer quotients scaled by class level
  const classLvl = config.classLevel ?? 4;
  const divisorMax =
    classLvl <= 3 ? Math.min(10, max) : classLvl <= 6 ? Math.min(15, max) : Math.min(25, max);
  const divisorMin = Math.max(2, Math.min(min, Math.max(2, divisorMax)));
  const divisor =
    config.timesTableFocus !== null
      ? config.timesTableFocus
      : randInt(divisorMin, Math.max(divisorMin, divisorMax));
  const quotientCap = classLvl <= 4 ? 15 : classLvl <= 8 ? 25 : 40;
  const quotientMax = Math.max(2, Math.min(quotientCap, Math.floor(Math.max(max, 24) / divisor)));
  const quotient = randInt(2, Math.max(2, quotientMax));
  const dividend = divisor * quotient;

  return {
    id: makeId(index),
    operation: 'div',
    expression: `${dividend} ÷ ${divisor}`,
    hasEqualsInExpression: false,
    answer: quotient,
    steps: buildDivisionSteps(dividend, divisor, quotient),
    hint: `Use the ${divisor} times table in reverse.`,
  };
}

function generateThreeTermArithmetic(
  op: 'add' | 'sub' | 'mul' | 'div',
  config: GeneratorConfig,
  index: number
): MathSum {
  const min = Math.max(1, Math.min(config.minNumber, config.maxNumber));
  const max = Math.max(min + 2, config.maxNumber);

  if (op === 'add') {
    const a = randInt(min, max);
    const b = randInt(min, max);
    const c = randInt(min, max);
    const answer = a + b + c;
    return {
      id: makeId(index),
      operation: 'add',
      expression: `${a} + ${b} + ${c}`,
      hasEqualsInExpression: false,
      answer,
      steps: [
        `Add the first two numbers: ${a} + ${b} = ${a + b}.`,
        `Then add the third number: ${a + b} + ${c} = ${answer}.`,
      ],
      hint: 'Group numbers that make multiples of 10 if possible.',
    };
  }

  if (op === 'sub') {
    const b = randInt(min, Math.max(min, Math.floor(max / 2)));
    const c = randInt(min, Math.max(min, Math.floor(max / 2)));
    let a = randInt(min, max);
    if (!config.allowNegatives && a < b + c) {
      a = b + c + randInt(1, Math.max(5, Math.floor(max / 3)));
    }
    const answer = a - b - c;
    return {
      id: makeId(index),
      operation: 'sub',
      expression: `${a} − ${b} − ${c}`,
      hasEqualsInExpression: false,
      answer,
      steps: [
        `Subtract ${b} from ${a}: ${a} − ${b} = ${a - b}.`,
        `Subtract ${c} from ${a - b}: ${a - b} − ${c} = ${answer}.`,
      ],
      hint: 'You can add the subtracted amounts together first, then take the total away.',
    };
  }

  // Order of operations for mul/div 3-term: Grade 9-12 can include subtraction/brackets style (a × b − c)
  const classLvl = config.classLevel ?? 6;
  const factorCap = classLvl >= 9 ? 18 : 12;
  const b = randInt(2, Math.min(factorCap, Math.max(4, max)));
  const c = randInt(2, Math.min(factorCap, Math.max(4, max)));
  const a = randInt(min, Math.min(max, classLvl >= 9 ? 250 : 100));
  const product = b * c;
  if (classLvl >= 9 && Math.random() < 0.5) {
    const answer = product - a;
    return {
      id: makeId(index),
      operation: op,
      expression: `${b} × ${c} − ${a}`,
      hasEqualsInExpression: false,
      answer,
      steps: [
        `Follow order of operations: multiply before subtracting.`,
        `First compute ${b} × ${c} = ${product}.`,
        `Then subtract ${a}: ${product} − ${a} = ${answer}.`,
      ],
      hint: 'Compute the multiplication product first, then subtract.',
    };
  }

  const answer = a + product;
  return {
    id: makeId(index),
    operation: op,
    expression: `${a} + ${b} × ${c}`,
    hasEqualsInExpression: false,
    answer,
    steps: [
      `Follow order of operations: multiply before adding.`,
      `First compute ${b} × ${c} = ${product}.`,
      `Then add ${a}: ${a} + ${product} = ${answer}.`,
    ],
    hint: 'Remember to multiply before adding.',
  };
}

function generateMissingNumberSum(config: GeneratorConfig, index: number): MathSum {
  const min = Math.max(1, Math.min(config.minNumber, config.maxNumber));
  const max = Math.max(min + 2, config.maxNumber);
  const classLvl = config.classLevel ?? 4;

  // Classes 8-12 get 2-step algebraic missing-number equations like "3 × ? + 12 = 57"
  if (classLvl >= 8 && Math.random() < 0.6) {
    const coeff = randInt(2, classLvl >= 10 ? 9 : 6);
    const unknown = randInt(3, classLvl >= 10 ? 24 : 15);
    const offset = randInt(5, Math.min(60, max));
    const useMinus = Math.random() < 0.45;
    const rhs = useMinus ? coeff * unknown - offset : coeff * unknown + offset;
    const expr = useMinus
      ? `${coeff} × ? − ${offset} = ${rhs}`
      : `${coeff} × ? + ${offset} = ${rhs}`;

    return {
      id: makeId(index),
      operation: 'missing',
      expression: expr,
      hasEqualsInExpression: true,
      answer: unknown,
      steps: [
        useMinus
          ? `Undo the subtraction first: ${rhs} + ${offset} = ${coeff * unknown}.`
          : `Undo the addition first: ${rhs} − ${offset} = ${coeff * unknown}.`,
        `Divide by the coefficient ${coeff}: ${coeff * unknown} ÷ ${coeff} = ${unknown}.`,
      ],
      hint: 'Isolate the ? term by undoing addition/subtraction first, then divide.',
    };
  }

  const variant = randInt(0, 2);

  if (variant === 0) {
    // ? + b = total
    const missing = randInt(min, max);
    const b = randInt(min, max);
    const total = missing + b;
    const hideFirst = Math.random() < 0.5;
    return {
      id: makeId(index),
      operation: 'missing',
      expression: hideFirst ? `? + ${b} = ${total}` : `${b} + ? = ${total}`,
      hasEqualsInExpression: true,
      answer: missing,
      steps: [
        `To find the missing addend, subtract the known part from the total.`,
        `${total} − ${b} = ${missing}.`,
        `Check: ${hideFirst ? `${missing} + ${b}` : `${b} + ${missing}`} = ${total}.`,
      ],
      hint: 'Use subtraction to find the missing part.',
    };
  }

  if (variant === 1) {
    // a - ? = result  or  ? - b = result
    const b = randInt(min, max);
    const result = randInt(min, max);
    const a = b + result;
    const hideFirst = Math.random() < 0.5;
    if (hideFirst) {
      return {
        id: makeId(index),
        operation: 'missing',
        expression: `? − ${b} = ${result}`,
        hasEqualsInExpression: true,
        answer: a,
        steps: [
          `Add ${b} back to ${result} to recover the starting number.`,
          `${result} + ${b} = ${a}.`,
        ],
        hint: 'Add the two known numbers to find the starting total.',
      };
    }
    return {
      id: makeId(index),
      operation: 'missing',
      expression: `${a} − ? = ${result}`,
      hasEqualsInExpression: true,
      answer: b,
      steps: [
        `Find the difference between ${a} and ${result}.`,
        `${a} − ${result} = ${b}.`,
      ],
      hint: 'Subtract the result from the starting number.',
    };
  }

  // ? × b = product
  const factorCap = classLvl >= 7 ? 16 : 12;
  const factorA = randInt(2, Math.min(factorCap, Math.max(6, max)));
  const factorB = randInt(2, Math.min(factorCap, Math.max(6, max)));
  const product = factorA * factorB;
  return {
    id: makeId(index),
    operation: 'missing',
    expression: `? × ${factorB} = ${product}`,
    hasEqualsInExpression: true,
    answer: factorA,
    steps: [
      `Divide the product by the known factor.`,
      `${product} ÷ ${factorB} = ${factorA}.`,
    ],
    hint: `Divide ${product} by ${factorB}.`,
  };
}

function generatePercentSum(config: GeneratorConfig, index: number): MathSum {
  // Clean percentage pairs that always result in exact whole numbers
  const classLvl = config.classLevel ?? 5;
  const percents =
    classLvl >= 9
      ? [15, 35, 45, 55, 65, 75, 85, 12, 18, 24]
      : [10, 20, 25, 50, 75, 5, 15, 30, 40, 60, 80];
  const pct = percents[randInt(0, percents.length - 1)];

  // Choose base multiplier so (pct * base) / 100 is an integer
  let step = 100;
  if (pct === 50) step = 2;
  else if (pct === 25 || pct === 75) step = 4;
  else if (pct === 20 || pct === 40 || pct === 60 || pct === 80) step = 5;
  else if (pct === 10 || pct === 30) step = 10;
  else if (pct === 5 || pct === 15 || pct === 35 || pct === 45 || pct === 55 || pct === 65 || pct === 85) step = 20;
  else if (pct === 12 || pct === 24) step = 25;
  else if (pct === 18) step = 50;

  const minMult = Math.max(1, Math.ceil(Math.max(10, config.minNumber) / step));
  const maxMult = Math.max(minMult + 1, Math.floor(Math.max(100, config.maxNumber) / step));
  const base = randInt(minMult, Math.min(maxMult, minMult + 20)) * step;
  const answer = (pct * base) / 100;

  const steps: string[] = [];
  if (pct === 50) {
    steps.push(`50% means half of the number.`, `${base} ÷ 2 = ${answer}.`);
  } else if (pct === 25) {
    steps.push(`25% means one quarter of the number.`, `${base} ÷ 4 = ${answer}.`);
  } else if (pct === 10) {
    steps.push(`10% means divide by 10.`, `${base} ÷ 10 = ${answer}.`);
  } else {
    const onePct = base / 100;
    const tenPct = base / 10;
    if (pct % 10 === 0) {
      steps.push(
        `Find 10% first: ${base} ÷ 10 = ${tenPct}.`,
        `Multiply by ${pct / 10}: ${tenPct} × ${pct / 10} = ${answer}.`
      );
    } else {
      steps.push(
        `Find 1% of ${base}: ${base} ÷ 100 = ${onePct}.`,
        `Multiply by ${pct}: ${onePct} × ${pct} = ${answer}.`
      );
    }
  }

  return {
    id: makeId(index),
    operation: 'percent',
    expression: `${pct}% of ${base}`,
    hasEqualsInExpression: false,
    answer,
    steps,
    hint: 'Find 10% or 1% first as a stepping stone.',
  };
}

export function generateSumsBatch(config: GeneratorConfig): MathSum[] {
  const ops: OperationType[] =
    config.operations.length > 0 ? config.operations : ['add'];
  const results: MathSum[] = [];
  const seenExpressions = new Set<string>();

  for (let i = 0; i < config.count; i++) {
    let candidate: MathSum | null = null;
    for (let attempt = 0; attempt < 8; attempt++) {
      const op = ops[i % ops.length];
      let nextSum: MathSum;

      if (op === 'missing') {
        nextSum = generateMissingNumberSum(config, i);
      } else if (op === 'percent') {
        nextSum = generatePercentSum(config, i);
      } else if (config.threeTermSums) {
        nextSum = generateThreeTermArithmetic(op, config, i);
      } else {
        nextSum = generateTwoTermArithmetic(op, config, i);
      }

      if (!seenExpressions.has(nextSum.expression) || attempt === 7) {
        candidate = nextSum;
        seenExpressions.add(nextSum.expression);
        break;
      }
    }
    if (candidate) {
      results.push(candidate);
    }
  }

  // Shuffle order slightly when multiple operations are selected so they interleave naturally
  if (ops.length > 1) {
    for (let i = results.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [results[i], results[j]] = [results[j], results[i]];
    }
  }

  return results;
}

export function formatOperationsLabel(operations: OperationType[]): string {
  if (operations.length === 0) return 'Addition';
  if (operations.length === 1) return OPERATION_META[operations[0]].label;
  if (operations.length === 2) {
    return `${OPERATION_META[operations[0]].shortLabel} & ${OPERATION_META[operations[1]].shortLabel}`;
  }
  return `${operations.length} Mixed Operations`;
}

export function formatWorksheetPlainText(
  title: string,
  sums: MathSum[],
  includeAnswers: boolean
): string {
  const lines: string[] = [title, ''];
  sums.forEach((s, idx) => {
    const prompt = s.hasEqualsInExpression ? s.expression : `${s.expression} = _____`;
    lines.push(`${idx + 1}.  ${prompt}`);
  });

  if (includeAnswers) {
    lines.push('', '--- Answer Key ---', '');
    sums.forEach((s, idx) => {
      lines.push(`${idx + 1}.  ${s.answer}`);
    });
  }

  return lines.join('\n');
}
