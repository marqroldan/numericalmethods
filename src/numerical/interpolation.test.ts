import { describe, expect, it } from 'vitest';

import {
  evaluatePolynomial,
  lagrangeInterpolation,
  leastSquaresLinear,
  newtonDividedDifference,
  polynomialRegression,
} from './interpolation';
import { NumericalError } from './types';

const quadraticPoints = [
  { x: 0, y: 1 },
  { x: 1, y: 3 },
  { x: 2, y: 7 },
];

describe('Lagrange interpolation', () => {
  it('recovers x^2 + x + 1 from three points', () => {
    const result = lagrangeInterpolation({
      points: quadraticPoints,
      evaluateAt: 3,
    });

    expect(result.coefficients[0]).toBeCloseTo(1, 10);
    expect(result.coefficients[1]).toBeCloseTo(1, 10);
    expect(result.coefficients[2]).toBeCloseTo(1, 10);
    expect(result.polynomial).toBe('x^2 + x + 1');
    expect(result.evaluatedValue).toBeCloseTo(13, 10);
    for (const fitted of result.fitted) {
      expect(fitted.interpolated).toBeCloseTo(fitted.observed, 8);
    }
  });

  it('handles non-equally spaced points', () => {
    const result = lagrangeInterpolation({
      points: [
        { x: 0, y: 0 },
        { x: 1, y: 1 },
        { x: 3, y: 9 },
      ],
      evaluateAt: 5,
    });

    expect(result.coefficients[0]).toBeCloseTo(0, 10);
    expect(result.coefficients[1]).toBeCloseTo(0, 10);
    expect(result.coefficients[2]).toBeCloseTo(1, 10);
    expect(result.evaluatedValue).toBeCloseTo(25, 8);
  });

  it('rejects duplicate x values and invalid coordinates', () => {
    expect(() =>
      lagrangeInterpolation({
        points: [
          { x: 0, y: 1 },
          { x: 0, y: 2 },
        ],
      }),
    ).toThrow(/distinct x/);
    expect(() => lagrangeInterpolation({ points: [] })).toThrow(
      /at least 1 data point/,
    );
    expect(() =>
      lagrangeInterpolation({
        points: [{ x: Number.NaN, y: 1 }],
      }),
    ).toThrow(NumericalError);
    expect(() =>
      lagrangeInterpolation({
        points: quadraticPoints,
        evaluateAt: Number.NaN,
      }),
    ).toThrow(/Evaluation point/);
  });
});

describe('Newton divided-difference interpolation', () => {
  it('produces the same polynomial as Lagrange and exposes the table', () => {
    const result = newtonDividedDifference({
      points: quadraticPoints,
      evaluateAt: 4,
    });

    expect(result.coefficients[0]).toBeCloseTo(1, 10);
    expect(result.coefficients[1]).toBeCloseTo(1, 10);
    expect(result.coefficients[2]).toBeCloseTo(1, 10);
    expect(result.polynomial).toBe('x^2 + x + 1');
    expect(result.evaluatedValue).toBeCloseTo(21, 8);
    expect(result.dividedDifferences).toEqual([[1, 3, 7], [2, 4], [1]]);
  });

  it('evaluates the polynomial helper in ascending coefficient order', () => {
    expect(evaluatePolynomial([1, 1, 1], 3)).toBe(13);
    expect(evaluatePolynomial([-2, 3], 4)).toBe(10);
  });

  it('validates points and minimum data count', () => {
    expect(() =>
      newtonDividedDifference({
        points: [
          { x: 1, y: 1 },
          { x: 1, y: 3 },
        ],
      }),
    ).toThrow(/distinct x/);
    expect(() => newtonDividedDifference({ points: [] })).toThrow(
      /at least 1 data point/,
    );
  });
});

describe('least-squares linear regression', () => {
  it('recovers an exact line and reports r^2 = 1', () => {
    const result = leastSquaresLinear({
      points: [-1, 0, 1, 2, 3].map((x) => ({ x, y: 2 * x + 1 })),
    });

    expect(result.coefficients[0]).toBeCloseTo(1, 10);
    expect(result.coefficients[1]).toBeCloseTo(2, 10);
    expect(result.polynomial).toBe('2x + 1');
    expect(result.rSquared).toBeCloseTo(1, 10);
    for (const fitted of result.fitted) {
      expect(Math.abs(fitted.residual)).toBeLessThan(1e-10);
    }
  });

  it('fits noisy decreasing data and computes residuals', () => {
    const result = leastSquaresLinear({
      points: [
        { x: 0, y: 3 },
        { x: 1, y: 1 },
        { x: 2, y: 2 },
      ],
    });

    expect(result.coefficients[1]).toBeCloseTo(-0.5, 10);
    expect(result.coefficients[0]).toBeCloseTo(2.5, 10);
    expect(result.rSquared).toBeGreaterThan(0);
    expect(result.rSquared).toBeLessThan(1);
    for (const fitted of result.fitted) {
      expect(fitted.residual).toBeCloseTo(
        fitted.observed - fitted.predicted,
        12,
      );
    }
  });

  it('handles a constant y series and rejects insufficient x variation', () => {
    const constant = leastSquaresLinear({
      points: [
        { x: 0, y: 5 },
        { x: 1, y: 5 },
        { x: 2, y: 5 },
      ],
    });
    expect(constant.coefficients[0]).toBeCloseTo(5, 10);
    expect(constant.coefficients[1]).toBeCloseTo(0, 10);
    expect(constant.rSquared).toBe(1);

    expect(() =>
      leastSquaresLinear({
        points: [
          { x: 1, y: 1 },
          { x: 1, y: 2 },
        ],
      }),
    ).toThrow(/distinct x/);
    expect(() => leastSquaresLinear({ points: [{ x: 1, y: 1 }] })).toThrow(
      /at least 2 data points/,
    );
  });
});

describe('polynomial regression', () => {
  const cubicPoints = [-2, -1, 0, 1, 2, 3].map((x) => ({
    x,
    y: x * x * x - 2 * x + 4,
  }));

  it('recovers an exact cubic through normal equations', () => {
    const result = polynomialRegression({ points: cubicPoints, degree: 3 });

    expect(result.coefficients[0]).toBeCloseTo(4, 7);
    expect(result.coefficients[1]).toBeCloseTo(-2, 7);
    expect(result.coefficients[2]).toBeCloseTo(0, 7);
    expect(result.coefficients[3]).toBeCloseTo(1, 7);
    expect(result.rSquared).toBeCloseTo(1, 10);
    expect(result.polynomial).toBe('x^3 - 2x + 4');
  });

  it('recovers a quadratic using degree 2 and fits a lower-degree approximation', () => {
    const exact = polynomialRegression({
      points: [
        { x: -1, y: 6 },
        { x: 0, y: 2 },
        { x: 1, y: 2 },
        { x: 2, y: 6 },
      ],
      degree: 2,
    });
    expect(exact.coefficients[0]).toBeCloseTo(2, 8);
    expect(exact.coefficients[1]).toBeCloseTo(-2, 8);
    expect(exact.coefficients[2]).toBeCloseTo(2, 8);

    const linearApproximation = polynomialRegression({
      points: [
        { x: -1, y: 1 },
        { x: 0, y: 0 },
        { x: 1, y: 1 },
      ],
      degree: 1,
    });
    expect(linearApproximation.coefficients).toHaveLength(2);
    expect(linearApproximation.rSquared).toBeCloseTo(0, 8);
  });

  it('validates degree and data count', () => {
    expect(() =>
      polynomialRegression({ points: cubicPoints, degree: -1 }),
    ).toThrow(/degree/);
    expect(() =>
      polynomialRegression({ points: cubicPoints, degree: 2.5 }),
    ).toThrow(/degree/);
    expect(() =>
      polynomialRegression({ points: cubicPoints, degree: 9 }),
    ).toThrow(/degree/);
    expect(() =>
      polynomialRegression({
        points: [
          { x: 0, y: 1 },
          { x: 1, y: 2 },
        ],
        degree: 2,
      }),
    ).toThrow(/at least 3 data points/);
  });
});
