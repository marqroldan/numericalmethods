import { compileExpression } from './expression';
import { NumericalError } from './types';

export interface DerivativeEvaluation {
  x: number;
  f: number;
}

export interface DifferenceResult {
  approximation: number;
  h: number;
  evaluations: DerivativeEvaluation[];
}

export interface RichardsonResult {
  approximation: number;
  converged: boolean;
  levelsUsed: number;
  table: number[][];
}

const prepare = (expression: string) => {
  const compiled = compileExpression(expression, ['x']);
  return (x: number): number => compiled.evaluate({ x });
};

const validatePoint = (x: number, h: number) => {
  if (!Number.isFinite(x)) {
    throw new NumericalError('Evaluation point x must be finite.');
  }
  if (!Number.isFinite(h) || h <= 0) {
    throw new NumericalError('Step size h must be a positive finite number.');
  }
};

export const forwardDividedDifference = (options: {
  expression: string;
  x: number;
  h: number;
}): DifferenceResult => {
  const { x, h } = options;
  validatePoint(x, h);
  const evaluate = prepare(options.expression);
  const fX = evaluate(x);
  const fXPlusH = evaluate(x + h);

  return {
    approximation: (fXPlusH - fX) / h,
    h,
    evaluations: [
      { x, f: fX },
      { x: x + h, f: fXPlusH },
    ],
  };
};

export const backwardDividedDifference = (options: {
  expression: string;
  x: number;
  h: number;
}): DifferenceResult => {
  const { x, h } = options;
  validatePoint(x, h);
  const evaluate = prepare(options.expression);
  const fXMinusH = evaluate(x - h);
  const fX = evaluate(x);

  return {
    approximation: (fX - fXMinusH) / h,
    h,
    evaluations: [
      { x: x - h, f: fXMinusH },
      { x, f: fX },
    ],
  };
};

export const centeredDividedDifference = (options: {
  expression: string;
  x: number;
  h: number;
}): DifferenceResult => {
  const { x, h } = options;
  validatePoint(x, h);
  const evaluate = prepare(options.expression);
  const fXMinusH = evaluate(x - h);
  const fX = evaluate(x);
  const fXPlusH = evaluate(x + h);

  return {
    approximation: (fXPlusH - fXMinusH) / (2 * h),
    h,
    evaluations: [
      { x: x - h, f: fXMinusH },
      { x, f: fX },
      { x: x + h, f: fXPlusH },
    ],
  };
};

/**
 * Richardson extrapolation of the centered difference quotient. Because the
 * centered difference has O(h^2) error, successive rows are combined with
 * factors 4^j.
 */
export const richardsonExtrapolation = (options: {
  expression: string;
  x: number;
  h: number;
  levels: number;
  tolerance?: number;
}): RichardsonResult => {
  const { x, h, levels } = options;
  validatePoint(x, h);

  if (!Number.isInteger(levels) || levels < 1 || levels > 16) {
    throw new NumericalError('Levels must be an integer between 1 and 16.');
  }

  const tolerance = options.tolerance ?? 1e-10;
  if (!Number.isFinite(tolerance) || tolerance <= 0) {
    throw new NumericalError('Tolerance must be a positive finite number.');
  }

  const evaluate = prepare(options.expression);
  const table: number[][] = [];
  let converged = false;
  let levelsUsed = 0;

  for (let level = 0; level < levels; level += 1) {
    const row = new Array<number>(level + 1).fill(0);
    const currentH = h / 2 ** level;
    row[0] = (evaluate(x + currentH) - evaluate(x - currentH)) / (2 * currentH);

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
