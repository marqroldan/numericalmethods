import { formatPolynomial, requireSquareMatrix } from './format';
import { luSolve } from './linearAlgebra';
import { NumericalError } from './types';

export interface DataPoint {
  x: number;
  y: number;
}

export interface FittedPoint {
  x: number;
  observed: number;
  interpolated: number;
}

export interface InterpolationResult {
  /** Coefficients in ascending order: c0 + c1*x + c2*x^2 + ... */
  coefficients: number[];
  polynomial: string;
  fitted: FittedPoint[];
  evaluatedValue?: number;
}

export interface NewtonInterpolationResult extends InterpolationResult {
  /** Triangular divided-difference table: row j contains order-j entries. */
  dividedDifferences: number[][];
}

export interface RegressionResult {
  /** Coefficients in ascending order. */
  coefficients: number[];
  polynomial: string;
  rSquared: number;
  fitted: Array<{
    x: number;
    observed: number;
    predicted: number;
    residual: number;
  }>;
}

const validatePoints = (
  points: DataPoint[],
  label: string,
  options: { minCount: number; distinctX?: boolean },
) => {
  if (!Array.isArray(points) || points.length < options.minCount) {
    throw new NumericalError(
      `${label} requires at least ${options.minCount} data point${options.minCount === 1 ? '' : 's'}.`,
    );
  }

  const seenX = new Set<number>();

  for (const [index, point] of points.entries()) {
    if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) {
      throw new NumericalError(
        `Data point ${index + 1} must have finite x and y values.`,
      );
    }

    if (options.distinctX) {
      if (seenX.has(point.x)) {
        throw new NumericalError(
          `Interpolation requires distinct x values; duplicate x = ${point.x}.`,
        );
      }
      seenX.add(point.x);
    }
  }
};

const multiplyPolynomials = (left: number[], right: number[]): number[] => {
  const result = new Array<number>(left.length + right.length - 1).fill(0);

  for (const [leftIndex, leftValue] of left.entries()) {
    for (const [rightIndex, rightValue] of right.entries()) {
      result[leftIndex + rightIndex] += leftValue * rightValue;
    }
  }

  return result;
};

export const evaluatePolynomial = (
  coefficientsAscending: number[],
  x: number,
): number => {
  let result = 0;

  for (let index = coefficientsAscending.length - 1; index >= 0; index -= 1) {
    result = result * x + coefficientsAscending[index];
  }

  return result;
};

const fitPoints = (
  points: DataPoint[],
  evaluate: (x: number) => number,
): FittedPoint[] =>
  points.map((point) => ({
    x: point.x,
    observed: point.y,
    interpolated: evaluate(point.x),
  }));

const validateEvaluationPoint = (evaluateAt?: number) => {
  if (evaluateAt !== undefined && !Number.isFinite(evaluateAt)) {
    throw new NumericalError(
      'Evaluation point must be a finite number when provided.',
    );
  }
};

/** Lagrange interpolating polynomial through the supplied distinct points. */
export const lagrangeInterpolation = (options: {
  points: DataPoint[];
  evaluateAt?: number;
}): InterpolationResult => {
  const { points, evaluateAt } = options;
  validatePoints(points, 'Lagrange interpolation', {
    minCount: 1,
    distinctX: true,
  });
  validateEvaluationPoint(evaluateAt);

  const count = points.length;
  const coefficients = new Array<number>(count).fill(0);

  for (let index = 0; index < count; index += 1) {
    let basis = [1];
    let denominator = 1;

    for (let other = 0; other < count; other += 1) {
      if (other === index) continue;
      basis = multiplyPolynomials(basis, [-points[other].x, 1]);
      denominator *= points[index].x - points[other].x;
    }

    const scale = points[index].y / denominator;
    for (const [power, value] of basis.entries()) {
      coefficients[power] += scale * value;
    }
  }

  const evaluate = (x: number) => evaluatePolynomial(coefficients, x);
  return {
    coefficients,
    polynomial: formatPolynomial(coefficients),
    fitted: fitPoints(points, evaluate),
    evaluatedValue: evaluateAt === undefined ? undefined : evaluate(evaluateAt),
  };
};

/** Newton's divided-difference interpolating polynomial. */
export const newtonDividedDifference = (options: {
  points: DataPoint[];
  evaluateAt?: number;
}): NewtonInterpolationResult => {
  const { points, evaluateAt } = options;
  validatePoints(points, 'Newton divided-difference interpolation', {
    minCount: 1,
    distinctX: true,
  });
  validateEvaluationPoint(evaluateAt);

  const count = points.length;
  const dividedDifferences: number[][] = [points.map((point) => point.y)];

  for (let order = 1; order < count; order += 1) {
    const previous = dividedDifferences[order - 1];
    const row: number[] = [];

    for (let index = 0; index < count - order; index += 1) {
      row.push(
        (previous[index + 1] - previous[index]) /
          (points[index + order].x - points[index].x),
      );
    }

    dividedDifferences.push(row);
  }

  const newtonCoefficients = dividedDifferences.map((row) => row[0]);
  const coefficients = new Array<number>(count).fill(0);
  let basis = [1];

  for (let index = 0; index < count; index += 1) {
    for (const [power, value] of basis.entries()) {
      coefficients[power] += newtonCoefficients[index] * value;
    }
    basis = multiplyPolynomials(basis, [-points[index].x, 1]);
  }

  const evaluate = (x: number) => evaluatePolynomial(coefficients, x);
  return {
    coefficients,
    polynomial: formatPolynomial(coefficients),
    fitted: fitPoints(points, evaluate),
    evaluatedValue: evaluateAt === undefined ? undefined : evaluate(evaluateAt),
    dividedDifferences,
  };
};

const regressionResult = (
  points: DataPoint[],
  coefficients: number[],
): RegressionResult => {
  const evaluate = (x: number) => evaluatePolynomial(coefficients, x);
  const meanY = points.reduce((sum, point) => sum + point.y, 0) / points.length;
  let totalSumSquares = 0;
  let residualSumSquares = 0;
  const fitted = points.map((point) => {
    const predicted = evaluate(point.x);
    const residual = point.y - predicted;
    totalSumSquares += (point.y - meanY) ** 2;
    residualSumSquares += residual ** 2;
    return {
      x: point.x,
      observed: point.y,
      predicted,
      residual,
    };
  });

  const rSquared =
    totalSumSquares === 0
      ? 1
      : Math.max(0, 1 - residualSumSquares / totalSumSquares);

  return {
    coefficients,
    polynomial: formatPolynomial(coefficients),
    rSquared,
    fitted,
  };
};

/** Least-squares straight line y = a + b*x. */
export const leastSquaresLinear = (options: {
  points: DataPoint[];
}): RegressionResult => {
  const { points } = options;
  validatePoints(points, 'Least-squares regression', { minCount: 2 });

  const count = points.length;
  const sumX = points.reduce((sum, point) => sum + point.x, 0);
  const sumY = points.reduce((sum, point) => sum + point.y, 0);
  const sumXY = points.reduce((sum, point) => sum + point.x * point.y, 0);
  const sumXX = points.reduce((sum, point) => sum + point.x * point.x, 0);
  const denominator = count * sumXX - sumX * sumX;

  if (Math.abs(denominator) <= 1e-12) {
    throw new NumericalError(
      'Least-squares regression requires at least two distinct x values.',
    );
  }

  const slope = (count * sumXY - sumX * sumY) / denominator;
  const intercept = (sumY - slope * sumX) / count;

  return regressionResult(points, [intercept, slope]);
};

/** Least-squares polynomial regression of a chosen degree (normal equations). */
export const polynomialRegression = (options: {
  points: DataPoint[];
  degree: number;
}): RegressionResult => {
  const { points, degree } = options;

  if (!Number.isInteger(degree) || degree < 0 || degree > 8) {
    throw new NumericalError(
      'Polynomial degree must be an integer between 0 and 8.',
    );
  }

  validatePoints(points, 'Polynomial regression', {
    minCount: Math.max(1, degree + 1),
  });

  const size = degree + 1;
  const powers = new Array<number>(2 * degree + 1).fill(0);

  for (const point of points) {
    let power = 1;
    for (let exponent = 0; exponent <= 2 * degree; exponent += 1) {
      powers[exponent] += power;
      power *= point.x;
    }
  }

  const rightHandSide = new Array<number>(size).fill(0);
  for (const point of points) {
    let power = 1;
    for (let exponent = 0; exponent <= degree; exponent += 1) {
      rightHandSide[exponent] += point.y * power;
      power *= point.x;
    }
  }

  const matrix = Array.from({ length: size }, (_, row) =>
    Array.from({ length: size }, (_, column) => powers[row + column]),
  );
  requireSquareMatrix(matrix, 'Normal-equation matrix');
  const { solution } = luSolve(matrix, rightHandSide);
  return regressionResult(points, solution);
};
