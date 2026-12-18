import { describe, expect, it } from 'vitest';

import {
  MAX_COEFFICIENTS,
  MAX_DECIMAL_PLACES,
  coefficientsFactory,
  countPossibleRoots,
  evenReducer,
  getDecimalPlaces,
  normalizeDecimalPlaces,
  round,
  safeToFixed,
} from './index';

describe('getDecimalPlaces', () => {
  it('counts digits after the decimal point', () => {
    expect(getDecimalPlaces('0.00001')).toBe(5);
    expect(getDecimalPlaces('100')).toBe(0);
    expect(getDecimalPlaces('1.5e-3')).toBe(4);
  });

  it('handles exponent notation and clamps to the toFixed range', () => {
    expect(getDecimalPlaces('1e-5')).toBe(5);
    expect(getDecimalPlaces(`0.${'1'.repeat(200)}`)).toBe(MAX_DECIMAL_PLACES);
  });
});

describe('normalizeDecimalPlaces', () => {
  it('rejects values outside the toFixed range', () => {
    expect(normalizeDecimalPlaces(-4)).toBe(0);
    expect(normalizeDecimalPlaces(101)).toBe(MAX_DECIMAL_PLACES);
    expect(normalizeDecimalPlaces('not-a-number')).toBe(0);
    expect(normalizeDecimalPlaces('7')).toBe(7);
  });
});

describe('round', () => {
  it('rounds without throwing for hostile digit counts', () => {
    expect(round(1.2345, 2)).toBe(1.23);
    expect(() => round(1.2345, 999)).not.toThrow();
    expect(round('', 2)).toBe(0);
    expect(round(Number.NaN, 2)).toBeNaN();
  });

  it('rounds decimal halves without binary scaling artefacts', () => {
    expect(round(1.005, 2)).toBe(1.01);
    expect(round(2.675, 2)).toBe(2.68);
    expect(round(1.225, 2)).toBe(1.23);
    expect(round(-1.005, 2)).toBe(-1);
    expect(round(-0.0001, 2)).toBe(0);
  });

  it('leaves values unchanged when a decimal shift would overflow', () => {
    expect(round(1e308, 100)).toBe(1e308);
    expect(Number.isFinite(round(1e308, 100))).toBe(true);
    expect(Number.isInteger(round(1e21, 2))).toBe(true);
  });
});

describe('safeToFixed', () => {
  it('formats values and clamps the digit argument', () => {
    expect(safeToFixed(1.5, 2)).toBe('1.50');
    expect(() => safeToFixed(1, 999)).not.toThrow();
    expect(safeToFixed(Number.NaN, 2)).toBe('NaN');
  });

  it('uses the decimal rounding helper for display', () => {
    expect(safeToFixed(1.005, 2)).toBe('1.01');
    expect(safeToFixed(2.675, 2)).toBe('2.68');
    expect(safeToFixed(-0.0001, 2)).toBe('0.00');
  });
});

describe('coefficientsFactory', () => {
  it('accepts any whitespace and ignores invalid tokens', () => {
    expect(coefficientsFactory(' 1\t-4\n1  -10 ')).toEqual([1, -4, 1, -10]);
    expect(coefficientsFactory('1 x 2')).toEqual([1, 2]);
    expect(coefficientsFactory('')).toEqual([]);
  });

  it('bounds the number of accepted coefficients', () => {
    const coefficients = Array.from({ length: 200 }, (_, index) =>
      String(index + 1),
    ).join(' ');

    expect(coefficientsFactory(coefficients)).toHaveLength(MAX_COEFFICIENTS);
  });
});

describe('evenReducer', () => {
  it('returns an empty list for non-finite or negative input', () => {
    expect(evenReducer(-2)).toEqual([]);
    expect(evenReducer(Number.POSITIVE_INFINITY)).toEqual([]);
    expect(evenReducer(4)).toEqual([4, 2, 0]);
  });
});

describe('countPossibleRoots', () => {
  it('finds the real root combination for x^2 - 1', () => {
    expect(countPossibleRoots([1, 0, -1])).toEqual([
      expect.objectContaining({
        positive: 1,
        negative: 1,
        complex: 0,
        zero: 0,
      }),
    ]);
  });

  it('finds the complex combination for x^2 + 1', () => {
    expect(countPossibleRoots([1, 0, 1])).toEqual([
      expect.objectContaining({
        positive: 0,
        negative: 0,
        complex: 2,
        zero: 0,
      }),
    ]);
  });

  it('returns no combinations for an empty or all-zero polynomial', () => {
    expect(countPossibleRoots([])).toEqual([]);
    expect(countPossibleRoots([0, 0])).toEqual([]);
  });
});
