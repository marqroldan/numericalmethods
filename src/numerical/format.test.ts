import { describe, expect, it } from 'vitest';

import {
  formatNumber,
  formatPolynomial,
  formatVector,
  parseMatrix,
  parseNumberList,
  parseNumericTable,
  requireInteger,
  requireNumber,
  requireSquareMatrix,
} from './format';
import { NumericalError } from './types';

describe('formatNumber', () => {
  it('formats fixed and exponential values compactly', () => {
    expect(formatNumber(1.23456789, 4)).toBe('1.2346');
    expect(formatNumber(12.5, 4)).toBe('12.5');
    expect(formatNumber(0)).toBe('0');
    expect(formatNumber(-0)).toBe('0');
    expect(formatNumber(1e-6)).toBe('1e-6');
    expect(formatNumber(1e12)).toBe('1e12');
    expect(formatNumber(Number.NaN)).toBe('NaN');
    expect(formatNumber(Number.POSITIVE_INFINITY)).toBe('Infinity');
  });

  it('formats vectors', () => {
    expect(formatVector([1, 2.5, -0])).toBe('[1, 2.5, 0]');
  });
});

describe('formatPolynomial', () => {
  it('formats ascending coefficients with signs and powers', () => {
    expect(formatPolynomial([1, 1, 1])).toBe('x^2 + x + 1');
    expect(formatPolynomial([-1, 0, 2])).toBe('2x^2 - 1');
    expect(formatPolynomial([2, -1])).toBe('-x + 2');
    expect(formatPolynomial([0, 0])).toBe('0');
    expect(formatPolynomial([3], 't')).toBe('3');
  });
});

describe('input validation helpers', () => {
  it('requires finite numbers and integers', () => {
    expect(requireNumber(' 2.5 ', 'Value')).toBe(2.5);
    expect(requireNumber('1,200', 'Value')).toBe(1200);
    expect(() => requireNumber('', 'Value')).toThrow(NumericalError);
    expect(() => requireNumber('abc', 'Value')).toThrow(/finite number/);
    expect(() => requireNumber('Infinity', 'Value')).toThrow(/finite number/);

    expect(
      requireInteger('4', 'Count', { min: 1, max: 10, multipleOf: 2 }),
    ).toBe(4);
    expect(() => requireInteger('3', 'Count', { multipleOf: 2 })).toThrow(
      /multiple of 2/,
    );
    expect(() => requireInteger('1.5', 'Count')).toThrow(/integer/);
    expect(() => requireInteger('0', 'Count', { min: 1 })).toThrow(
      /at least 1/,
    );
    expect(() => requireInteger('11', 'Count', { max: 10 })).toThrow(
      /at most 10/,
    );
  });

  it('parses lists, tables, and matrices', () => {
    expect(parseNumberList('1 2, 3\n4', 'Vector')).toEqual([1, 2, 3, 4]);
    expect(parseNumberList('0, 0, 0', 'Initial guess')).toEqual([0, 0, 0]);
    expect(() => parseNumberList('', 'Vector')).toThrow(/required/);

    expect(parseNumericTable('0 1\n1 3\n2 7', 'Points', 2)).toEqual([
      [0, 1],
      [1, 3],
      [2, 7],
    ]);
    expect(parseNumericTable('1 2; 3 4', 'Matrix')).toEqual([
      [1, 2],
      [3, 4],
    ]);
    expect(() => parseNumericTable('1 2\n3', 'Matrix')).toThrow(
      /expected 2 values/,
    );
    expect(() => parseNumericTable('\n\n', 'Matrix')).toThrow(
      /at least one row/,
    );
    expect(() => parseMatrix('1 x\n3 4')).toThrow(/finite number/);
  });

  it('requires square matrices', () => {
    expect(
      requireSquareMatrix(
        [
          [1, 2],
          [3, 4],
        ],
        'A',
      ),
    ).toBe(2);
    expect(() =>
      requireSquareMatrix(
        [
          [1, 2, 3],
          [4, 5, 6],
        ],
        'A',
      ),
    ).toThrow(/square matrix/);
    expect(() => requireSquareMatrix([], 'A')).toThrow(/non-empty square/);
  });
});
