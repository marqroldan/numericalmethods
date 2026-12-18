import { describe, expect, it } from 'vitest';

import {
  ExpressionError,
  compileExpression,
  evaluateExpression,
} from './expression';

const valueAt = (source: string, x: number): number =>
  compileExpression(source).evaluate({ x });

describe('expression evaluation', () => {
  it('handles arithmetic precedence and parentheses', () => {
    expect(valueAt('2 + 3 * 4', 0)).toBe(14);
    expect(valueAt('(2 + 3) * 4', 0)).toBe(20);
    expect(valueAt('2^3^2', 0)).toBe(512);
    expect(valueAt('-x^2', 3)).toBe(-9);
    expect(valueAt('2x^2 + 3x - 1', 2)).toBe(13);
    expect(valueAt('2(x + 1)', 2)).toBe(6);
    expect(valueAt('(x + 1)(x - 1)', 3)).toBe(8);
    expect(valueAt('3sin(pi/2)', 0)).toBe(3);
  });

  it('supports trig, inverse trig, hyperbolic, and common functions', () => {
    expect(valueAt('sin(pi/2)', 0)).toBeCloseTo(1, 12);
    expect(valueAt('cos(0)', 0)).toBe(1);
    expect(valueAt('tan(pi/4)', 0)).toBeCloseTo(1, 12);
    expect(valueAt('sin(x)^2 + cos(x)^2', 0.7)).toBeCloseTo(1, 12);
    expect(valueAt('sec(0)', 0)).toBe(1);
    expect(valueAt('csc(pi/2)', 0)).toBe(1);
    expect(valueAt('cot(pi/4)', 0)).toBeCloseTo(1, 12);
    expect(valueAt('asin(1)', 0)).toBeCloseTo(Math.PI / 2, 12);
    expect(valueAt('acos(1)', 0)).toBe(0);
    expect(valueAt('atan(1)', 0)).toBeCloseTo(Math.PI / 4, 12);
    expect(valueAt('sinh(0)', 0)).toBe(0);
    expect(valueAt('cosh(0)', 0)).toBe(1);
    expect(valueAt('tanh(0)', 0)).toBe(0);
    expect(valueAt('exp(0)', 0)).toBe(1);
    expect(valueAt('ln(e)', 0)).toBe(1);
    expect(valueAt('log(e)', 0)).toBe(1);
    expect(valueAt('log10(1000)', 0)).toBe(3);
    expect(valueAt('sqrt(9)', 0)).toBe(3);
    expect(valueAt('cbrt(27)', 0)).toBe(3);
    expect(valueAt('abs(-2.5)', 0)).toBe(2.5);
    expect(valueAt('sign(-2.5)', 0)).toBe(-1);
    expect(valueAt('min(4, 2, 8)', 0)).toBe(2);
    expect(valueAt('max(4, 2, 8)', 0)).toBe(8);
    expect(valueAt('hypot(3, 4)', 0)).toBe(5);
    expect(valueAt('pow(2, 10)', 0)).toBe(1024);
    expect(valueAt('atan2(1, 1)', 0)).toBeCloseTo(Math.PI / 4, 12);
  });

  it('supports multiple variables, unicode symbols, and constants', () => {
    const compiled = compileExpression('x^2 + y^2', ['x', 'y']);
    expect(compiled.evaluate({ x: 3, y: 4 })).toBe(25);
    expect(evaluateExpression('π * r^2', { r: 2 }, ['r'])).toBeCloseTo(
      Math.PI * 4,
      12,
    );
    expect(valueAt('2 × 3', 0)).toBe(6);
    expect(valueAt('−x', 2)).toBe(-2);
    expect(valueAt('SIN(PI/2)', 0)).toBe(1);
  });

  it('rejects malformed, unknown, or dangerous input', () => {
    expect(() => compileExpression('')).toThrow(ExpressionError);
    expect(() => compileExpression('sin(')).toThrow(ExpressionError);
    expect(() => compileExpression('x +')).toThrow(ExpressionError);
    expect(() => compileExpression('unknownName + 1')).toThrow(
      /Unknown identifier/,
    );
    expect(() => compileExpression('sin(x')).toThrow(ExpressionError);
    expect(() => compileExpression('sin x')).toThrow(/requires parentheses/);
    expect(() => compileExpression('sin(1, 2)')).toThrow(/expects 1 argument/);
    expect(() => compileExpression('min(x)')).toThrow(/expects 2 or more/);
    expect(() => valueAt('sqrt(-1)', 0)).toThrow(/non-finite/);
    expect(() => valueAt('1/0', 0)).toThrow(/non-finite/);
    expect(() => compileExpression('process.exit(1)')).toThrow(ExpressionError);
    expect(() => compileExpression('x'.repeat(1001))).toThrow(/too long/);
    expect(() =>
      compileExpression('('.repeat(60) + 'x' + ')'.repeat(60)),
    ).toThrow(/nested too deeply/);
    expect(() =>
      compileExpression(Array.from({ length: 400 }, () => 'x').join('+')),
    ).toThrow(/too complex/);
  });

  it('requires finite values for referenced variables', () => {
    expect(() => compileExpression('x + 1').evaluate({})).toThrow(
      /requires a finite value/,
    );
    expect(() =>
      compileExpression('x + 1').evaluate({ x: Number.NaN }),
    ).toThrow(/requires a finite value/);
  });
});

describe('symbolic derivatives', () => {
  const derivativeAt = (source: string, x: number, variable = 'x'): number =>
    compileExpression(source)
      .derivative(variable)
      .evaluate({ [variable]: x });

  it('differentiates powers, products, quotients, and chains', () => {
    expect(derivativeAt('x^2', 3)).toBe(6);
    expect(derivativeAt('sin(x)', 0.5)).toBeCloseTo(Math.cos(0.5), 12);
    expect(derivativeAt('cos(x)', 0.5)).toBeCloseTo(-Math.sin(0.5), 12);
    expect(derivativeAt('x*sin(x)', 0.7)).toBeCloseTo(
      Math.sin(0.7) + 0.7 * Math.cos(0.7),
      12,
    );
    expect(derivativeAt('sin(x^2)', 0.7)).toBeCloseTo(
      2 * 0.7 * Math.cos(0.7 * 0.7),
      12,
    );
    expect(derivativeAt('(x^2 + 1)/(x - 2)', 4)).toBeCloseTo(
      (2 * 4 * 2 - (16 + 1)) / 4,
      12,
    );
    expect(derivativeAt('tan(x)', 0.3)).toBeCloseTo(1 / Math.cos(0.3) ** 2, 12);
  });

  it('differentiates logs, roots, exponentials, and general powers', () => {
    expect(derivativeAt('log(x)', 2)).toBeCloseTo(0.5, 12);
    expect(derivativeAt('ln(x)', 2)).toBeCloseTo(0.5, 12);
    expect(derivativeAt('log10(x)', 2)).toBeCloseTo(1 / (2 * Math.LN10), 12);
    expect(derivativeAt('log2(x)', 2)).toBeCloseTo(1 / (2 * Math.LN2), 12);
    expect(derivativeAt('sqrt(x)', 4)).toBeCloseTo(0.25, 12);
    expect(derivativeAt('cbrt(x)', 8)).toBeCloseTo(1 / 12, 12);
    expect(derivativeAt('exp(x)', 1)).toBeCloseTo(Math.E, 12);
    expect(derivativeAt('x^x', 2)).toBeCloseTo(4 * (Math.log(2) + 1), 12);
    expect(derivativeAt('abs(x)', -2)).toBe(-1);
  });

  it('rejects unsupported derivative requests clearly', () => {
    expect(() => compileExpression('x^2').derivative('y')).toThrow(
      /Cannot differentiate/,
    );
    expect(() => compileExpression('min(x, 2)', ['x']).derivative('x')).toThrow(
      /Cannot differentiate function "min"/,
    );
  });
});
