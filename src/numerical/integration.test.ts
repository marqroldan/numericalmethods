import { describe, expect, it } from 'vitest';

import {
  monteCarloIntegration,
  rombergIntegration,
  simpson13Multiple,
  simpson13Single,
  simpson38Multiple,
  simpson38Single,
  trapezoidalMultiple,
  trapezoidalSingle,
} from './integration';
import { NumericalError } from './types';

describe('trapezoidal rules', () => {
  it('computes the single-application rule for x^2 on [0, 1]', () => {
    const result = trapezoidalSingle({
      expression: 'x^2',
      a: 0,
      b: 1,
    });

    expect(result.approximation).toBeCloseTo(0.5, 12);
    expect(result.h).toBe(1);
    expect(result.points).toEqual([
      { x: 0, f: 0 },
      { x: 1, f: 1 },
    ]);
  });

  it('computes multiple-application trapezoidal approximations', () => {
    const two = trapezoidalMultiple({
      expression: 'x^2',
      a: 0,
      b: 1,
      n: 2,
    });
    const four = trapezoidalMultiple({
      expression: 'x^2',
      a: 0,
      b: 1,
      n: 4,
    });

    expect(two.approximation).toBeCloseTo(0.375, 12);
    expect(two.h).toBe(0.5);
    expect(two.points).toHaveLength(3);
    expect(four.approximation).toBeCloseTo(0.34375, 12);
    expect(four.points).toHaveLength(5);
  });
});

describe("Simpson's 1/3 rules", () => {
  it('is exact for a quadratic with one application', () => {
    const result = simpson13Single({
      expression: 'x^2',
      a: 0,
      b: 1,
    });

    expect(result.approximation).toBeCloseTo(1 / 3, 12);
    expect(result.points).toHaveLength(3);
  });

  it('integrates sin(x) on [0, pi] accurately with multiple applications', () => {
    const result = simpson13Multiple({
      expression: 'sin(x)',
      a: 0,
      b: Math.PI,
      n: 100,
    });

    expect(result.approximation).toBeCloseTo(2, 5);
    expect(result.points).toHaveLength(101);
  });

  it('requires an even number of subintervals', () => {
    expect(() =>
      simpson13Multiple({ expression: 'x^2', a: 0, b: 1, n: 3 }),
    ).toThrow(/multiple of 2/);
  });
});

describe("Simpson's 3/8 rules", () => {
  it('is exact for a quadratic with one application', () => {
    const result = simpson38Single({
      expression: 'x^2',
      a: 0,
      b: 1,
    });

    expect(result.approximation).toBeCloseTo(1 / 3, 12);
    expect(result.points).toHaveLength(4);
  });

  it('integrates a cubic exactly with multiple applications', () => {
    const result = simpson38Multiple({
      expression: 'x^3',
      a: 0,
      b: 2,
      n: 6,
    });

    expect(result.approximation).toBeCloseTo(4, 10);
  });

  it('requires a multiple of three subintervals', () => {
    expect(() =>
      simpson38Multiple({ expression: 'x^2', a: 0, b: 1, n: 4 }),
    ).toThrow(/multiple of 3/);
  });
});

describe('Romberg integration', () => {
  it('builds the extrapolation table and converges for x^2', () => {
    const result = rombergIntegration({
      expression: 'x^2',
      a: 0,
      b: 1,
      levels: 4,
      tolerance: 1e-12,
    });

    expect(result.converged).toBe(true);
    expect(result.approximation).toBeCloseTo(1 / 3, 12);
    expect(result.table[0][0]).toBeCloseTo(0.5, 12);
    expect(result.table[1][0]).toBeCloseTo(0.375, 12);
    expect(result.table[1][1]).toBeCloseTo(1 / 3, 12);
    expect(result.levelsUsed).toBeGreaterThanOrEqual(2);
  });

  it('converges for sin(x) on [0, pi]', () => {
    const result = rombergIntegration({
      expression: 'sin(x)',
      a: 0,
      b: Math.PI,
      levels: 8,
      tolerance: 1e-10,
    });

    expect(result.converged).toBe(true);
    expect(result.approximation).toBeCloseTo(2, 8);
  });

  it('validates levels and tolerance', () => {
    expect(() =>
      rombergIntegration({ expression: 'x^2', a: 0, b: 1, levels: 0 }),
    ).toThrow(/levels/);
    expect(() =>
      rombergIntegration({ expression: 'x^2', a: 0, b: 1, levels: 17 }),
    ).toThrow(/levels/);
    expect(() =>
      rombergIntegration({
        expression: 'x^2',
        a: 0,
        b: 1,
        levels: 4,
        tolerance: 0,
      }),
    ).toThrow(/Tolerance/);
  });
});

describe('Monte Carlo integration', () => {
  it('integrates a constant exactly with zero standard error', () => {
    const result = monteCarloIntegration({
      expression: '2',
      a: 0,
      b: 3,
      samples: 1000,
      seed: 42,
    });

    expect(result.approximation).toBeCloseTo(6, 12);
    expect(result.standardError).toBe(0);
    expect(result.confidenceInterval95[0]).toBeCloseTo(6, 12);
    expect(result.confidenceInterval95[1]).toBeCloseTo(6, 12);
    expect(result.preview).toHaveLength(50);
    expect(result.preview[0].sample).toBe(1);
  });

  it('is deterministic for a fixed seed and approximates x^2 on [0, 1]', () => {
    const first = monteCarloIntegration({
      expression: 'x^2',
      a: 0,
      b: 1,
      samples: 100000,
      seed: 12345,
    });
    const second = monteCarloIntegration({
      expression: 'x^2',
      a: 0,
      b: 1,
      samples: 100000,
      seed: 12345,
    });

    expect(first.approximation).toBe(second.approximation);
    expect(Math.abs(first.approximation - 1 / 3)).toBeLessThan(0.02);
    expect(first.standardError).toBeGreaterThan(0);
    expect(first.confidenceInterval95[0]).toBeLessThan(first.approximation);
    expect(first.confidenceInterval95[1]).toBeGreaterThan(first.approximation);
  });

  it('validates samples and seed', () => {
    expect(() =>
      monteCarloIntegration({
        expression: 'x',
        a: 0,
        b: 1,
        samples: 0,
        seed: 1,
      }),
    ).toThrow(/Sample count/);
    expect(() =>
      monteCarloIntegration({
        expression: 'x',
        a: 0,
        b: 1,
        samples: 1000001,
        seed: 1,
      }),
    ).toThrow(/Sample count/);
    expect(() =>
      monteCarloIntegration({
        expression: 'x',
        a: 0,
        b: 1,
        samples: 10,
        seed: 1.5,
      }),
    ).toThrow(/Seed/);
  });
});

describe('integration input validation', () => {
  it('rejects equal or non-finite limits and invalid interval counts', () => {
    expect(() => trapezoidalSingle({ expression: 'x^2', a: 1, b: 1 })).toThrow(
      NumericalError,
    );
    expect(() =>
      trapezoidalSingle({ expression: 'x^2', a: Number.NaN, b: 1 }),
    ).toThrow(/finite/);
    expect(() =>
      trapezoidalMultiple({ expression: 'x^2', a: 0, b: 1, n: 0 }),
    ).toThrow(/subintervals/);
    expect(() =>
      trapezoidalMultiple({ expression: 'x^2', a: 0, b: 1, n: 1.5 }),
    ).toThrow(/subintervals/);
    expect(() =>
      trapezoidalMultiple({ expression: 'x^2', a: 0, b: 1, n: 100001 }),
    ).toThrow(/subintervals/);
  });

  it('reports domain errors from the expression', () => {
    expect(() =>
      trapezoidalSingle({ expression: 'sqrt(x)', a: -1, b: 0 }),
    ).toThrow(/non-finite|domain/);
    expect(() => trapezoidalSingle({ expression: '', a: 0, b: 1 })).toThrow(
      /required/,
    );
  });
});
