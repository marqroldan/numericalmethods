import { compileExpression } from './expression';
import { NumericalError } from './types';

export interface IntegrationPoint {
  x: number;
  f: number;
}

export interface SingleRuleResult {
  approximation: number;
  h: number;
  points: IntegrationPoint[];
}

export interface CompositeRuleResult {
  approximation: number;
  h: number;
  n: number;
  points: IntegrationPoint[];
}

export interface RombergResult {
  approximation: number;
  converged: boolean;
  levelsUsed: number;
  table: number[][];
}

export interface MonteCarloPreviewPoint {
  sample: number;
  u: number;
  x: number;
  f: number;
}

export interface MonteCarloResult {
  approximation: number;
  standardError: number;
  samples: number;
  seed: number;
  confidenceInterval95: [number, number];
  preview: MonteCarloPreviewPoint[];
}

const MAX_INTERVALS = 100_000;
const MAX_SAMPLES = 1_000_000;
const PREVIEW_SIZE = 50;

const prepareFunction = (expression: string) => {
  const compiled = compileExpression(expression, ['x']);
  return (x: number): number => compiled.evaluate({ x });
};

const validateBounds = (a: number, b: number) => {
  if (!Number.isFinite(a) || !Number.isFinite(b)) {
    throw new NumericalError(
      'Integration limits a and b must be finite numbers.',
    );
  }
  if (a === b) {
    throw new NumericalError(
      'Integration limits must differ (b must not equal a).',
    );
  }
};

const validateIntervals = (
  n: number,
  options: { multipleOf?: number } = {},
) => {
  if (!Number.isInteger(n) || n < 1 || n > MAX_INTERVALS) {
    throw new NumericalError(
      `Number of subintervals must be an integer between 1 and ${MAX_INTERVALS}.`,
    );
  }
  if (options.multipleOf !== undefined && n % options.multipleOf !== 0) {
    throw new NumericalError(
      `Number of subintervals must be a multiple of ${options.multipleOf}.`,
    );
  }
};

const samplePoints = (
  evaluate: (x: number) => number,
  a: number,
  b: number,
  n: number,
): IntegrationPoint[] => {
  const h = (b - a) / n;
  const points: IntegrationPoint[] = [];

  for (let index = 0; index <= n; index += 1) {
    const x = index === n ? b : a + index * h;
    points.push({ x, f: evaluate(x) });
  }

  return points;
};

export const trapezoidalSingle = (options: {
  expression: string;
  a: number;
  b: number;
}): SingleRuleResult => {
  const { a, b } = options;
  validateBounds(a, b);
  const evaluate = prepareFunction(options.expression);
  const h = b - a;
  const fA = evaluate(a);
  const fB = evaluate(b);

  return {
    approximation: (h / 2) * (fA + fB),
    h,
    points: [
      { x: a, f: fA },
      { x: b, f: fB },
    ],
  };
};

export const trapezoidalMultiple = (options: {
  expression: string;
  a: number;
  b: number;
  n: number;
}): CompositeRuleResult => {
  const { a, b, n } = options;
  validateBounds(a, b);
  validateIntervals(n);
  const evaluate = prepareFunction(options.expression);
  const points = samplePoints(evaluate, a, b, n);
  const h = (b - a) / n;
  let sum = 0.5 * (points[0].f + points[n].f);

  for (let index = 1; index < n; index += 1) {
    sum += points[index].f;
  }

  return { approximation: h * sum, h, n, points };
};

export const simpson13Single = (options: {
  expression: string;
  a: number;
  b: number;
}): SingleRuleResult => {
  const { a, b } = options;
  validateBounds(a, b);
  const evaluate = prepareFunction(options.expression);
  const h = (b - a) / 2;
  const points = samplePoints(evaluate, a, b, 2);

  return {
    approximation: (h / 3) * (points[0].f + 4 * points[1].f + points[2].f),
    h,
    points,
  };
};

export const simpson13Multiple = (options: {
  expression: string;
  a: number;
  b: number;
  n: number;
}): CompositeRuleResult => {
  const { a, b, n } = options;
  validateBounds(a, b);
  validateIntervals(n, { multipleOf: 2 });
  const evaluate = prepareFunction(options.expression);
  const points = samplePoints(evaluate, a, b, n);
  const h = (b - a) / n;
  let weightedSum = points[0].f + points[n].f;

  for (let index = 1; index < n; index += 1) {
    weightedSum += (index % 2 === 0 ? 2 : 4) * points[index].f;
  }

  return { approximation: (h / 3) * weightedSum, h, n, points };
};

export const simpson38Single = (options: {
  expression: string;
  a: number;
  b: number;
}): SingleRuleResult => {
  const { a, b } = options;
  validateBounds(a, b);
  const evaluate = prepareFunction(options.expression);
  const h = (b - a) / 3;
  const points = samplePoints(evaluate, a, b, 3);

  return {
    approximation:
      ((3 * h) / 8) *
      (points[0].f + 3 * points[1].f + 3 * points[2].f + points[3].f),
    h,
    points,
  };
};

export const simpson38Multiple = (options: {
  expression: string;
  a: number;
  b: number;
  n: number;
}): CompositeRuleResult => {
  const { a, b, n } = options;
  validateBounds(a, b);
  validateIntervals(n, { multipleOf: 3 });
  const evaluate = prepareFunction(options.expression);
  const points = samplePoints(evaluate, a, b, n);
  const h = (b - a) / n;
  let weightedSum = points[0].f + points[n].f;

  for (let index = 1; index < n; index += 1) {
    weightedSum += (index % 3 === 0 ? 2 : 3) * points[index].f;
  }

  return { approximation: ((3 * h) / 8) * weightedSum, h, n, points };
};

export const rombergIntegration = (options: {
  expression: string;
  a: number;
  b: number;
  levels: number;
  tolerance?: number;
}): RombergResult => {
  const { a, b, levels } = options;
  validateBounds(a, b);

  if (!Number.isInteger(levels) || levels < 1 || levels > 16) {
    throw new NumericalError(
      'Romberg levels must be an integer between 1 and 16.',
    );
  }

  const tolerance = options.tolerance ?? 1e-10;
  if (!Number.isFinite(tolerance) || tolerance <= 0) {
    throw new NumericalError('Tolerance must be a positive finite number.');
  }

  const evaluate = prepareFunction(options.expression);
  const table: number[][] = [];
  let converged = false;
  let levelsUsed = 0;

  for (let level = 0; level < levels; level += 1) {
    const row = new Array<number>(level + 1).fill(0);
    const n = 2 ** level;
    const h = (b - a) / n;
    let trapezoidSum: number;

    if (level === 0) {
      trapezoidSum = (h / 2) * (evaluate(a) + evaluate(b));
    } else {
      let interiorSum = 0;
      for (let index = 1; index <= n; index += 2) {
        interiorSum += evaluate(a + index * h);
      }
      const previous = table[level - 1][0];
      trapezoidSum = 0.5 * previous + h * interiorSum;
    }

    row[0] = trapezoidSum;

    for (let column = 1; column <= level; column += 1) {
      const factor = 4 ** column;
      row[column] =
        (factor * row[column - 1] - table[level - 1][column - 1]) /
        (factor - 1);
    }

    table.push(row);
    levelsUsed = level + 1;

    if (
      level >= 1 &&
      Math.abs(row[level] - table[level - 1][level - 1]) <= tolerance
    ) {
      converged = true;
      break;
    }
  }

  const lastRow = table[table.length - 1];
  return {
    approximation: lastRow[lastRow.length - 1],
    converged,
    levelsUsed,
    table,
  };
};

const mulberry32 = (seed: number) => {
  let state = seed >>> 0;

  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
};

/** Seeded Monte Carlo estimate of an integral over [a, b]. */
export const monteCarloIntegration = (options: {
  expression: string;
  a: number;
  b: number;
  samples: number;
  seed: number;
}): MonteCarloResult => {
  const { a, b, samples, seed } = options;
  validateBounds(a, b);

  if (!Number.isInteger(samples) || samples < 1 || samples > MAX_SAMPLES) {
    throw new NumericalError(
      `Sample count must be an integer between 1 and ${MAX_SAMPLES}.`,
    );
  }
  if (!Number.isFinite(seed) || !Number.isInteger(seed)) {
    throw new NumericalError('Seed must be a finite integer.');
  }

  const evaluate = prepareFunction(options.expression);
  const random = mulberry32(seed);
  const width = b - a;
  const preview: MonteCarloPreviewPoint[] = [];
  let sum = 0;
  let sumSquares = 0;

  for (let index = 0; index < samples; index += 1) {
    const u = random();
    const x = a + u * width;
    const fx = evaluate(x);
    sum += fx;
    sumSquares += fx * fx;

    if (index < PREVIEW_SIZE) {
      preview.push({ sample: index + 1, u, x, f: fx });
    }
  }

  const mean = sum / samples;
  const approximation = width * mean;
  let standardError = 0;

  if (samples > 1) {
    const variance = Math.max(
      0,
      (sumSquares - samples * mean * mean) / (samples - 1),
    );
    standardError = width * Math.sqrt(variance / samples);
  }

  return {
    approximation,
    standardError,
    samples,
    seed,
    confidenceInterval95: [
      approximation - 1.96 * standardError,
      approximation + 1.96 * standardError,
    ],
    preview,
  };
};
