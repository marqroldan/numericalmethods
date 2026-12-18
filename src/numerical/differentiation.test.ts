import { describe, expect, it } from 'vitest';

import {
  backwardDividedDifference,
  centeredDividedDifference,
  forwardDividedDifference,
  richardsonExtrapolation,
} from './differentiation';
import { NumericalError } from './types';

describe('divided-difference derivative approximations', () => {
  it('gives exact derivative estimates for x^2', () => {
    const forward = forwardDividedDifference({
      expression: 'x^2',
      x: 2,
      h: 0.1,
    });
    const backward = backwardDividedDifference({
      expression: 'x^2',
      x: 2,
      h: 0.1,
    });
    const centered = centeredDividedDifference({
      expression: 'x^2',
      x: 2,
      h: 0.1,
    });

    expect(forward.approximation).toBeCloseTo(4.1, 12);
    expect(backward.approximation).toBeCloseTo(3.9, 12);
    expect(centered.approximation).toBeCloseTo(4, 12);
    expect(forward.evaluations).toHaveLength(2);
    expect(backward.evaluations).toHaveLength(2);
    expect(centered.evaluations).toHaveLength(3);
    expect(centered.evaluations[0].x).toBeCloseTo(1.9, 12);
    expect(centered.evaluations[2].x).toBeCloseTo(2.1, 12);
  });

  it('approximates trig derivatives', () => {
    const centered = centeredDividedDifference({
      expression: 'sin(x)',
      x: 1,
      h: 1e-5,
    });

    expect(centered.approximation).toBeCloseTo(Math.cos(1), 9);
  });

  it('validates point, step size, and expression', () => {
    expect(() =>
      forwardDividedDifference({ expression: 'x^2', x: Number.NaN, h: 0.1 }),
    ).toThrow(/point x/);
    expect(() =>
      backwardDividedDifference({ expression: 'x^2', x: 1, h: 0 }),
    ).toThrow(NumericalError);
    expect(() =>
      centeredDividedDifference({ expression: 'x^2', x: 1, h: -0.1 }),
    ).toThrow(/Step size/);
    expect(() =>
      centeredDividedDifference({ expression: '', x: 1, h: 0.1 }),
    ).toThrow(/required/);
    expect(() =>
      centeredDividedDifference({ expression: 'log(x)', x: -1, h: 0.1 }),
    ).toThrow(/non-finite|domain/);
  });
});

describe('Richardson extrapolation', () => {
  it('recovers the exact derivative of x^3 and exposes the table', () => {
    const result = richardsonExtrapolation({
      expression: 'x^3',
      x: 2,
      h: 0.2,
      levels: 4,
      tolerance: 1e-12,
    });

    expect(result.converged).toBe(true);
    expect(result.approximation).toBeCloseTo(12, 12);
    expect(result.table[0][0]).toBeCloseTo(12.04, 12);
    expect(result.table[1][1]).toBeCloseTo(12, 12);
    expect(result.table[2][2]).toBeCloseTo(12, 12);
  });

  it('converges accurately for sin(x) at x = 1', () => {
    const result = richardsonExtrapolation({
      expression: 'sin(x)',
      x: 1,
      h: 0.2,
      levels: 8,
      tolerance: 1e-10,
    });

    expect(result.converged).toBe(true);
    expect(result.approximation).toBeCloseTo(Math.cos(1), 9);
  });

  it('validates levels and tolerance', () => {
    expect(() =>
      richardsonExtrapolation({
        expression: 'x^3',
        x: 2,
        h: 0.2,
        levels: 0,
      }),
    ).toThrow(/Levels/);
    expect(() =>
      richardsonExtrapolation({
        expression: 'x^3',
        x: 2,
        h: 0.2,
        levels: 17,
      }),
    ).toThrow(/Levels/);
    expect(() =>
      richardsonExtrapolation({
        expression: 'x^3',
        x: 2,
        h: 0.2,
        levels: 4,
        tolerance: -1,
      }),
    ).toThrow(/Tolerance/);
  });
});
