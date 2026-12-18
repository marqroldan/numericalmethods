import { coefficientsFactory } from '@Utils/math';

import { compileExpression } from './expression';
import { NumericalError } from './types';

export interface ComplexNumber {
  re: number;
  im: number;
}

export interface NewtonIteration {
  iteration: number;
  x: number;
  f: number;
  derivative: number;
  nextX: number;
  step: number;
}

export interface NewtonResult {
  root: number;
  iterations: number;
  converged: boolean;
  history: NewtonIteration[];
}

export interface FixedPointIteration {
  iteration: number;
  x: number;
  nextX: number;
  step: number;
}

export interface FixedPointResult {
  fixedPoint: number;
  iterations: number;
  converged: boolean;
  history: FixedPointIteration[];
}

export interface MullerIteration {
  iteration: number;
  x: ComplexNumber;
  f: ComplexNumber;
  step: number;
}

export interface MullerResult {
  root: ComplexNumber;
  iterations: number;
  converged: boolean;
  history: MullerIteration[];
}

export interface QuadraticFactor {
  r: number;
  s: number;
  roots: ComplexNumber[];
}

export interface BairstowHistoryRecord {
  factorIndex: number;
  iteration: number;
  r: number;
  s: number;
  deltaR: number;
  deltaS: number;
  remainderU: number;
  remainderV: number;
}

export interface BairstowResult {
  roots: ComplexNumber[];
  factors: QuadraticFactor[];
  iterations: number;
  converged: boolean;
  history: BairstowHistoryRecord[];
}

export const COMPLEX_ZERO: ComplexNumber = { re: 0, im: 0 };

const complex = (re: number, im = 0): ComplexNumber => ({ re, im });

const complexAdd = (
  left: ComplexNumber,
  right: ComplexNumber,
): ComplexNumber => ({
  re: left.re + right.re,
  im: left.im + right.im,
});

const complexSub = (
  left: ComplexNumber,
  right: ComplexNumber,
): ComplexNumber => ({
  re: left.re - right.re,
  im: left.im - right.im,
});

const complexMul = (
  left: ComplexNumber,
  right: ComplexNumber,
): ComplexNumber => ({
  re: left.re * right.re - left.im * right.im,
  im: left.re * right.im + left.im * right.re,
});

const complexScale = (value: ComplexNumber, scalar: number): ComplexNumber => ({
  re: value.re * scalar,
  im: value.im * scalar,
});

const complexDiv = (
  numerator: ComplexNumber,
  denominator: ComplexNumber,
): ComplexNumber => {
  const squaredMagnitude =
    denominator.re * denominator.re + denominator.im * denominator.im;

  if (squaredMagnitude === 0) {
    throw new NumericalError('Division by zero in complex arithmetic.');
  }

  return {
    re:
      (numerator.re * denominator.re + numerator.im * denominator.im) /
      squaredMagnitude,
    im:
      (numerator.im * denominator.re - numerator.re * denominator.im) /
      squaredMagnitude,
  };
};

const complexAbs = (value: ComplexNumber): number =>
  Math.hypot(value.re, value.im);

const complexSqrt = (value: ComplexNumber): ComplexNumber => {
  const magnitude = complexAbs(value);
  const realPart = Math.sqrt(Math.max(0, (magnitude + value.re) / 2));
  const imaginaryMagnitude = Math.sqrt(Math.max(0, (magnitude - value.re) / 2));

  if (realPart === 0) {
    return {
      re: 0,
      im: value.im >= 0 ? imaginaryMagnitude : -imaginaryMagnitude,
    };
  }

  return {
    re: realPart,
    im: value.im >= 0 ? imaginaryMagnitude : -imaginaryMagnitude,
  };
};

const validatePositiveTolerance = (tolerance: number) => {
  if (!Number.isFinite(tolerance) || tolerance <= 0) {
    throw new NumericalError('Tolerance must be a positive finite number.');
  }
};

const validateMaxIterations = (maxIterations: number) => {
  if (
    !Number.isInteger(maxIterations) ||
    maxIterations < 1 ||
    maxIterations > 1000
  ) {
    throw new NumericalError(
      'Maximum iterations must be an integer between 1 and 1000.',
    );
  }
};

/** Newton-Raphson (also known as Newton's method) for a real expression. */
export const newtonRaphson = (options: {
  expression: string;
  derivative?: string;
  initialGuess: number;
  tolerance: number;
  maxIterations: number;
}): NewtonResult => {
  const { initialGuess, tolerance, maxIterations } = options;
  validatePositiveTolerance(tolerance);
  validateMaxIterations(maxIterations);

  if (!Number.isFinite(initialGuess)) {
    throw new NumericalError('Initial guess must be finite.');
  }

  const expression = compileExpression(options.expression, ['x']);
  const derivativeExpression =
    options.derivative && options.derivative.trim()
      ? compileExpression(options.derivative, ['x'])
      : expression.derivative('x');

  const history: NewtonIteration[] = [];
  let x = initialGuess;
  let converged = false;

  for (let iteration = 1; iteration <= maxIterations; iteration += 1) {
    const f = expression.evaluate({ x });
    const derivative = derivativeExpression.evaluate({ x });

    if (Math.abs(derivative) <= 1e-14) {
      throw new NumericalError(
        `Derivative is zero at x = ${x}; Newton-Raphson cannot continue.`,
      );
    }

    const nextX = x - f / derivative;
    if (!Number.isFinite(nextX)) {
      throw new NumericalError('Newton-Raphson produced a non-finite iterate.');
    }

    const step = Math.abs(nextX - x);
    history.push({ iteration, x, f, derivative, nextX, step });
    x = nextX;

    if (step <= tolerance) {
      converged = true;
      break;
    }
  }

  return { root: x, iterations: history.length, converged, history };
};

/** Fixed-point iteration x_{k+1} = g(x_k). */
export const fixedPointIteration = (options: {
  expression: string;
  initialGuess: number;
  tolerance: number;
  maxIterations: number;
}): FixedPointResult => {
  const { initialGuess, tolerance, maxIterations } = options;
  validatePositiveTolerance(tolerance);
  validateMaxIterations(maxIterations);

  if (!Number.isFinite(initialGuess)) {
    throw new NumericalError('Initial guess must be finite.');
  }

  const g = compileExpression(options.expression, ['x']);
  const history: FixedPointIteration[] = [];
  let x = initialGuess;
  let converged = false;

  for (let iteration = 1; iteration <= maxIterations; iteration += 1) {
    const nextX = g.evaluate({ x });
    const step = Math.abs(nextX - x);
    history.push({ iteration, x, nextX, step });
    x = nextX;

    if (step <= tolerance) {
      converged = true;
      break;
    }
  }

  return { fixedPoint: x, iterations: history.length, converged, history };
};

const evaluateComplexPolynomial = (
  coefficientsAscending: number[],
  value: ComplexNumber,
): ComplexNumber => {
  let result = complex(0);

  for (let index = coefficientsAscending.length - 1; index >= 0; index -= 1) {
    result = complexAdd(
      complexMul(result, value),
      complex(coefficientsAscending[index]),
    );
  }

  return result;
};

const parsePolynomial = (coefficients: string): number[] => {
  const descending = coefficientsFactory(coefficients);

  if (!descending.length) {
    throw new NumericalError('Polynomial coefficients are required.');
  }

  let firstNonZero = 0;
  while (
    firstNonZero < descending.length - 1 &&
    descending[firstNonZero] === 0
  ) {
    firstNonZero += 1;
  }

  return descending.slice(firstNonZero);
};

/** Muller's method for a real-coefficient polynomial (supports complex roots). */
export const muller = (options: {
  coefficients: string;
  initialGuesses: [number, number, number];
  tolerance: number;
  maxIterations: number;
}): MullerResult => {
  const { initialGuesses, tolerance, maxIterations } = options;
  validatePositiveTolerance(tolerance);
  validateMaxIterations(maxIterations);

  if (initialGuesses.some((guess) => !Number.isFinite(guess))) {
    throw new NumericalError('All three initial guesses must be finite.');
  }
  if (new Set(initialGuesses).size !== 3) {
    throw new NumericalError(
      "Muller's method requires three distinct initial guesses.",
    );
  }

  const coefficientsDescending = parsePolynomial(options.coefficients);
  const coefficientsAscending = [...coefficientsDescending].reverse();
  let [x0, x1, x2] = initialGuesses.map((guess) => complex(guess)) as [
    ComplexNumber,
    ComplexNumber,
    ComplexNumber,
  ];
  const history: MullerIteration[] = [];
  let converged = false;

  for (let iteration = 1; iteration <= maxIterations; iteration += 1) {
    const f0 = evaluateComplexPolynomial(coefficientsAscending, x0);
    const f1 = evaluateComplexPolynomial(coefficientsAscending, x1);
    const f2 = evaluateComplexPolynomial(coefficientsAscending, x2);
    const h1 = complexSub(x1, x0);
    const h2 = complexSub(x2, x1);

    if (complexAbs(h1) === 0 || complexAbs(h2) === 0) {
      throw new NumericalError(
        "Muller's method encountered repeated iterates.",
      );
    }

    const delta1 = complexDiv(complexSub(f1, f0), h1);
    const delta2 = complexDiv(complexSub(f2, f1), h2);
    const denominator = complexAdd(h2, h1);
    if (complexAbs(denominator) === 0) {
      throw new NumericalError(
        "Muller's method encountered a zero denominator.",
      );
    }

    const a = complexDiv(complexSub(delta2, delta1), denominator);
    const b = complexAdd(complexMul(a, h2), delta2);
    const discriminant = complexSub(
      complexMul(b, b),
      complexScale(complexMul(a, f2), 4),
    );
    const squareRoot = complexSqrt(discriminant);
    const denominatorPlus = complexAdd(b, squareRoot);
    const denominatorMinus = complexSub(b, squareRoot);
    const chosenDenominator =
      complexAbs(denominatorPlus) >= complexAbs(denominatorMinus)
        ? denominatorPlus
        : denominatorMinus;

    if (complexAbs(chosenDenominator) === 0) {
      throw new NumericalError(
        "Muller's method encountered a zero quadratic denominator.",
      );
    }

    const x3 = complexSub(
      x2,
      complexDiv(complexScale(f2, 2), chosenDenominator),
    );
    const f3 = evaluateComplexPolynomial(coefficientsAscending, x3);
    const step = complexAbs(complexSub(x3, x2));
    history.push({ iteration, x: x3, f: f3, step });
    x0 = x1;
    x1 = x2;
    x2 = x3;

    if (step <= tolerance || complexAbs(f3) <= tolerance * 1e-2) {
      converged = true;
      break;
    }
  }

  return { root: x2, iterations: history.length, converged, history };
};

interface BairstowFactorResult {
  r: number;
  s: number;
  quotient: number[];
  roots: ComplexNumber[];
  iterations: number;
  converged: boolean;
  history: BairstowHistoryRecord[];
}

const bairstowFactor = (
  coefficientsDescending: number[],
  options: {
    initialR: number;
    initialS: number;
    tolerance: number;
    maxIterations: number;
  },
  factorIndex: number,
): BairstowFactorResult => {
  const { initialR, initialS, tolerance, maxIterations } = options;
  const degree = coefficientsDescending.length - 1;
  const a = coefficientsDescending;
  let r = initialR;
  let s = initialS;
  const history: BairstowHistoryRecord[] = [];
  let converged = false;
  let quotient = a.slice(0, -2);

  for (let iteration = 1; iteration <= maxIterations; iteration += 1) {
    const b = new Array<number>(degree + 1).fill(0);
    b[0] = a[0];
    if (degree >= 1) b[1] = a[1] + r * b[0];
    for (let index = 2; index <= degree; index += 1) {
      b[index] = a[index] + r * b[index - 1] + s * b[index - 2];
    }

    const u = b[degree - 1];
    const v = a[degree] + s * b[degree - 2];

    if (Math.max(Math.abs(u), Math.abs(v)) <= tolerance) {
      quotient = b.slice(0, degree - 1);
      converged = true;
      break;
    }

    const c = new Array<number>(degree + 1).fill(0);
    c[0] = b[0];
    if (degree >= 1) c[1] = b[1] + r * c[0];
    for (let index = 2; index <= degree; index += 1) {
      c[index] = b[index] + r * c[index - 1] + s * c[index - 2];
    }

    const cAt = (index: number): number => (index >= 0 ? c[index] : 0);
    const bAt = (index: number): number => (index >= 0 ? b[index] : 0);
    const j11 = cAt(degree - 2);
    const j12 = cAt(degree - 3);
    const j21 = s * cAt(degree - 3);
    const j22 = bAt(degree - 2) + s * cAt(degree - 4);
    const determinant = j11 * j22 - j12 * j21;

    if (Math.abs(determinant) <= 1e-14) {
      throw new NumericalError(
        `Bairstow derivative matrix is singular at r = ${r}, s = ${s}; try different starting values.`,
      );
    }

    const deltaR = (-u * j22 + j12 * v) / determinant;
    const deltaS = (-j11 * v + u * j21) / determinant;
    r += deltaR;
    s += deltaS;
    history.push({
      factorIndex,
      iteration,
      r,
      s,
      deltaR,
      deltaS,
      remainderU: u,
      remainderV: v,
    });

    if (!Number.isFinite(r) || !Number.isFinite(s)) {
      throw new NumericalError(
        "Bairstow's method produced a non-finite factor.",
      );
    }
  }

  if (!converged) {
    quotient = a.slice(0, -2);
  }

  const discriminant = r * r + 4 * s;
  const roots: ComplexNumber[] =
    discriminant >= 0
      ? [
          { re: (r + Math.sqrt(discriminant)) / 2, im: 0 },
          { re: (r - Math.sqrt(discriminant)) / 2, im: 0 },
        ]
      : [
          { re: r / 2, im: Math.sqrt(-discriminant) / 2 },
          { re: r / 2, im: -Math.sqrt(-discriminant) / 2 },
        ];

  return {
    r,
    s,
    quotient,
    roots,
    iterations: history.length,
    converged,
    history,
  };
};

/** Bairstow's method, deflating successive quadratic factors to recover all roots. */
export const bairstow = (options: {
  coefficients: string;
  initialR: number;
  initialS: number;
  tolerance: number;
  maxIterations: number;
}): BairstowResult => {
  const { initialR, initialS, tolerance, maxIterations } = options;
  validatePositiveTolerance(tolerance);
  validateMaxIterations(maxIterations);

  if (!Number.isFinite(initialR) || !Number.isFinite(initialS)) {
    throw new NumericalError(
      'Initial quadratic guesses r and s must be finite.',
    );
  }

  let remaining = parsePolynomial(options.coefficients);
  if (remaining.length < 3) {
    throw new NumericalError(
      "Bairstow's method requires a polynomial of degree at least 2.",
    );
  }

  const factors: QuadraticFactor[] = [];
  const roots: ComplexNumber[] = [];
  const history: BairstowHistoryRecord[] = [];
  let iterations = 0;
  let converged = true;
  let factorIndex = 0;

  while (remaining.length > 3) {
    const factor = bairstowFactor(
      remaining,
      { initialR, initialS, tolerance, maxIterations },
      factorIndex,
    );
    iterations += factor.iterations;
    history.push(...factor.history);
    converged = converged && factor.converged;
    factors.push({ r: factor.r, s: factor.s, roots: factor.roots });
    roots.push(...factor.roots);
    remaining = factor.quotient;
    factorIndex += 1;

    if (!factor.converged) {
      break;
    }
  }

  if (converged && remaining.length === 3) {
    const r = -remaining[1] / remaining[0];
    const s = -remaining[2] / remaining[0];
    const discriminant = r * r + 4 * s;
    const quadraticRoots: ComplexNumber[] =
      discriminant >= 0
        ? [
            { re: (r + Math.sqrt(discriminant)) / 2, im: 0 },
            { re: (r - Math.sqrt(discriminant)) / 2, im: 0 },
          ]
        : [
            { re: r / 2, im: Math.sqrt(-discriminant) / 2 },
            { re: r / 2, im: -Math.sqrt(-discriminant) / 2 },
          ];
    factors.push({ r, s, roots: quadraticRoots });
    roots.push(...quadraticRoots);
  } else if (converged && remaining.length === 2) {
    const root = -remaining[1] / remaining[0];
    roots.push({ re: root, im: 0 });
  }

  return { roots, factors, iterations, converged, history };
};
