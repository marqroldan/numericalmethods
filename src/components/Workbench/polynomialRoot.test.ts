import { NumericalError } from '@Numerical';
import { describe, expect, it } from 'vitest';

import {
  createPolynomialFormValues,
  previewPolynomial,
  roundingFromTolerance,
  runPolynomialRoot,
  tabulatePolynomial,
} from './polynomialRoot';
import type { PolynomialMethodId } from './polynomialRoot';

const methodIds: PolynomialMethodId[] = ['bisection', 'regulafalsi', 'secant'];

const summaryOf = (result: ReturnType<typeof runPolynomialRoot>) =>
  Object.fromEntries(result.summary.map((item) => [item.label, item.value]));

const valuesWith = (overrides: Record<string, string>) => ({
  ...createPolynomialFormValues(),
  ...overrides,
});

describe.each(methodIds)('%s polynomial root adapter', (methodId) => {
  it('computes the default cubic and returns the unified result shape', () => {
    const result = runPolynomialRoot(methodId, createPolynomialFormValues());
    const summary = summaryOf(result);
    const root = Number(summary['Root estimate x₂']);
    const residual = Number(summary['Residual f(x₂)']);

    expect(Number.isFinite(root)).toBe(true);
    expect(Number.isFinite(residual)).toBe(true);
    expect(Math.abs(root ** 3 - 4 * root ** 2 + root - 10)).toBeLessThan(0.01);
    expect(Number(summary.Iterations)).toBeGreaterThan(0);
    expect(['Tolerance satisfied', 'Root found']).toContain(summary.Status);
    expect(result.notes ?? []).toEqual([]);

    const table = result.tables?.[0];
    expect(table).toBeDefined();
    expect(table?.columns).toEqual([
      'k',
      'x₀',
      'x₂',
      'x₁',
      'f(x₀)',
      'f(x₂)',
      'f(x₁)',
      'Update',
    ]);
    expect(table?.rows.length).toBeGreaterThan(0);
    for (const row of table?.rows ?? []) {
      expect(row).toHaveLength(8);
    }
  });
});

describe('polynomial root validation', () => {
  it('rejects invalid coefficients and bounds with specific messages', () => {
    expect(() =>
      runPolynomialRoot('bisection', valuesWith({ coefficients: '' })),
    ).toThrow(/Coefficients is required/);
    expect(() =>
      runPolynomialRoot('bisection', valuesWith({ coefficients: '1 nope 2' })),
    ).toThrow(/Coefficients entry 2/);
    expect(() =>
      runPolynomialRoot('bisection', valuesWith({ coefficients: '0 0' })),
    ).toThrow(/cannot be zero/);
    expect(() =>
      runPolynomialRoot('bisection', valuesWith({ lowerBound: 'abc' })),
    ).toThrow(/First endpoint x₀/);
    expect(() =>
      runPolynomialRoot('bisection', valuesWith({ upperBound: '4' })),
    ).toThrow(/must be different/);
  });

  it('rejects invalid stopping, iteration, and rounding settings', () => {
    expect(() =>
      runPolynomialRoot('bisection', valuesWith({ tolerance: '0' })),
    ).toThrow(/Tolerance must be greater than 0/);
    expect(() =>
      runPolynomialRoot('bisection', valuesWith({ iterationLimit: '0' })),
    ).toThrow(/Iteration limit/);
    expect(() =>
      runPolynomialRoot('bisection', valuesWith({ iterationLimit: '2.5' })),
    ).toThrow(/must be an integer/);
    expect(() =>
      runPolynomialRoot('bisection', valuesWith({ stoppingRule: 'bad' })),
    ).toThrow(/stopping rule/i);
    expect(() =>
      runPolynomialRoot('bisection', valuesWith({ roundingDerived: '-1' })),
    ).toThrow(/Rounding places for x₂/);
  });

  it('reports a bracket error for bracketing methods', () => {
    const nonBracketing = valuesWith({
      coefficients: '1 0 0.5',
      lowerBound: '0',
      upperBound: '1',
    });

    expect(() => runPolynomialRoot('bisection', nonBracketing)).toThrow(
      NumericalError,
    );
    expect(() => runPolynomialRoot('bisection', nonBracketing)).toThrow(
      /do not bracket a root/,
    );
    expect(() => runPolynomialRoot('regulafalsi', nonBracketing)).toThrow(
      /do not bracket a root/,
    );
  });

  it('allows Secant to start with same-sign seeds and surfaces engine notes', () => {
    const result = runPolynomialRoot(
      'secant',
      valuesWith({
        coefficients: '1 0 1',
        lowerBound: '0',
        upperBound: '1',
      }),
    );
    const summary = summaryOf(result);

    expect(summary.Status).toBe('Stopped early');
    expect((result.notes ?? []).join(' ')).toMatch(/non-finite/i);
  });

  it('adds an iteration-limit note when the budget is exhausted', () => {
    const result = runPolynomialRoot(
      'bisection',
      valuesWith({ iterationLimit: '1' }),
    );
    const summary = summaryOf(result);

    expect(summary.Status).toBe('Stopped early');
    expect((result.notes ?? []).join(' ')).toMatch(/Maximum iterations/);
    expect(result.tables?.[0].rows.length).toBe(1);
  });
});

describe('polynomial preview and values locator helpers', () => {
  it('derives auto rounding places from the tolerance', () => {
    expect(roundingFromTolerance('0.00001')).toEqual({
      roundingSmallest: '5',
      roundingDerived: '5',
      roundingLargest: '5',
      roundingFSmallest: '6',
      roundingFDerived: '6',
      roundingFLargest: '6',
    });
    expect(roundingFromTolerance('0.0001').roundingDerived).toBe('4');
    expect(roundingFromTolerance('1e-7').roundingFDerived).toBe('8');
  });

  it('previews a polynomial and returns null for malformed coefficients', () => {
    const preview = previewPolynomial('1 -4 1 -10');

    expect(preview?.expression).toBe('x^3 - 4x^2 + x - 10');
    expect(preview?.coefficientsDescending).toEqual([1, -4, 1, -10]);
    expect(previewPolynomial('1 nope 2')).toBeNull();
    expect(previewPolynomial('')).toBeNull();
  });

  it('tabulates values and finds sign changes over a clamped integer range', () => {
    const tabulated = tabulatePolynomial([1, 0, -2], '0', '2');

    expect(tabulated?.values).toEqual([
      { x: 0, y: -2 },
      { x: 1, y: -1 },
      { x: 2, y: 2 },
    ]);
    expect(tabulated?.signChanges).toEqual([
      { left: { x: 1, y: -1 }, right: { x: 2, y: 2 } },
    ]);
    expect(tabulatePolynomial([1, 0, -2], '2', '0')?.values).toEqual(
      tabulated?.values,
    );
    expect(tabulatePolynomial([1, 0, -2], 'bad', '2')).toBeNull();
    expect(tabulatePolynomial([], '0', '2')).toBeNull();
  });
});
