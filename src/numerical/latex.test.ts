import { describe, expect, it } from 'vitest';

import { ExpressionError, compileExpression } from './expression';
import {
  derivativeToLatex,
  expressionToLatex,
  formatLatexNumber,
  polynomialToLatex,
} from './latex';

describe('LaTeX expression rendering', () => {
  it('typesets polynomials, powers, and products', () => {
    expect(expressionToLatex('x^2 - 2')).toBe('x^{2} - 2');
    expect(expressionToLatex('2x^2 + 3x - 1')).toBe('2x^{2} + 3x - 1');
    expect(expressionToLatex('(x + 1)(x - 1)')).toBe(
      '\\left(x + 1\\right)\\,\\left(x - 1\\right)',
    );
    expect(expressionToLatex('-x^2')).toBe('-x^{2}');
    expect(expressionToLatex('(-2)^x')).toBe('\\left(-2\\right)^{x}');
    expect(expressionToLatex('x^-2')).toBe('x^{-2}');
  });

  it('renders fractions, roots, and functions with proper grouping', () => {
    expect(expressionToLatex('(x + 1)/(x - 1)')).toBe('\\frac{x + 1}{x - 1}');
    expect(expressionToLatex('1/x + sqrt(x^2 + 9)')).toBe(
      '\\frac{1}{x} + \\sqrt{x^{2} + 9}',
    );
    expect(expressionToLatex('sin(2x) + cos(pi x)')).toBe(
      '\\sin\\left(2x\\right) + \\cos\\left(\\pi\\,x\\right)',
    );
    expect(expressionToLatex('log(x) + log10(x) + log2(x)')).toBe(
      '\\ln\\left(x\\right) + \\log_{10}\\left(x\\right) + \\log_{2}\\left(x\\right)',
    );
    expect(expressionToLatex('cbrt(x) + pow(x + 1, 2)')).toBe(
      '\\sqrt[3]{x} + \\left(x + 1\\right)^{2}',
    );
    expect(expressionToLatex('abs(x) + floor(x) + ceil(x)')).toBe(
      '\\left|x\\right| + \\left\\lfloor x \\right\\rfloor + \\left\\lceil x \\right\\rceil',
    );
    expect(expressionToLatex('asin(x) + atan(x) + tanh(x) + exp(x)')).toBe(
      '\\arcsin\\left(x\\right) + \\arctan\\left(x\\right) + \\tanh\\left(x\\right) + \\exp\\left(x\\right)',
    );
  });

  it('keeps symbolic constants and formats numbers compactly', () => {
    expect(expressionToLatex('pi')).toBe('\\pi');
    expect(expressionToLatex('2pi + tau')).toBe('2\\pi + \\tau');
    expect(expressionToLatex('e^(x)')).toBe('e^{x}');
    expect(expressionToLatex('3.14159')).toBe('3.14159');
    expect(formatLatexNumber(0.00001)).toBe('0.00001');
    expect(formatLatexNumber(1.5e-7)).toBe('1.5\\times 10^{-7}');
    expect(formatLatexNumber(-2.5e-7)).toBe('-2.5\\times 10^{-7}');
    expect(formatLatexNumber(0.30000000000000004)).toBe('0.30000000000000004');
    expect(formatLatexNumber(3.141592653589793)).toBe('3.141592653589793');
    expect(formatLatexNumber(-0)).toBe('0');
  });

  it('supports ODE variables and second derivatives', () => {
    expect(expressionToLatex('x + sin(y) + yp^2', ['x', 'y', 'yp'])).toBe(
      "x + \\sin\\left(y\\right) + y'^{2}",
    );
  });

  it('renders symbolic derivatives', () => {
    expect(derivativeToLatex('x^3 - 2x + 1')).toBe('3x^{2} - 2');
    expect(derivativeToLatex('sin(x)^2')).toBe(
      '2\\sin\\left(x\\right)\\,\\cos\\left(x\\right)',
    );
    expect(derivativeToLatex('\\frac{1}{x}')).toBe('-\\frac{1}{x^{2}}');
    expect(derivativeToLatex('x^2', 'x')).toBe('2x');
  });

  it('renders polynomials from coefficients', () => {
    expect(polynomialToLatex([-10, 1, -4, 1])).toBe('x^{3} - 4x^{2} + x - 10');
    expect(polynomialToLatex([1, 1, 1])).toBe('x^{2} + x + 1');
    expect(polynomialToLatex([-2, 0, 1])).toBe('x^{2} - 2');
    expect(polynomialToLatex([1, 0, -2])).toBe('-2x^{2} + 1');
    expect(polynomialToLatex([0, 0, 0])).toBe('0');
    expect(polynomialToLatex([5])).toBe('5');
    expect(polynomialToLatex([0, 1, 0, -1])).toBe('-x^{3} + x');
    expect(polynomialToLatex([Math.PI, 0, 1])).toBe(
      'x^{2} + 3.141592653589793',
    );
  });

  it('rejects malformed expressions in the renderer', () => {
    expect(() => expressionToLatex('sin(')).toThrow(ExpressionError);
    expect(() => expressionToLatex('')).toThrow(/required/);
  });
});

describe('LaTeX input support', () => {
  const value = (source: string, x = 2): number =>
    compileExpression(source).evaluate({ x });

  it('accepts fractions, roots, exponents, and math delimiters', () => {
    expect(value('\\frac{x^2 - 1}{x + 1}', 3)).toBe(2);
    expect(value('\\dfrac{1}{2} x^{2}', 4)).toBe(8);
    expect(value('$\\frac{\\sqrt{x^2 + 9}}{5}$', 4)).toBe(1);
    expect(value('\\sqrt[3]{27}')).toBe(3);
    expect(value('\\sqrt[4]{16}')).toBe(2);
    expect(value('e^{x}', 1)).toBeCloseTo(Math.E, 12);
    expect(value('x^{-2}', 2)).toBe(0.25);
    expect(value('\\(\\frac12 + \\frac13\\)')).toBeCloseTo(5 / 6, 12);
  });

  it('accepts LaTeX operators, constants, functions, and delimiters', () => {
    expect(value('\\sin\\left(\\frac{\\pi}{2}\\right)')).toBeCloseTo(1, 12);
    expect(value('\\left(x+1\\right)\\left(x-1\\right)', 3)).toBe(8);
    expect(value('2\\cdot\\pi + \\tau')).toBeCloseTo(4 * Math.PI, 12);
    expect(value('\\ln(e^{x}) + \\log_{10}(100)', 2)).toBeCloseTo(4, 12);
    expect(value('\\log_{2}(x)', 8)).toBe(3);
    expect(value('\\sqrt{x^2 + 1} + \\operatorname{abs}(x)', 3)).toBeCloseTo(
      Math.sqrt(10) + 3,
      12,
    );
    expect(value('\\arctan(1)')).toBeCloseTo(Math.PI / 4, 12);
    expect(value('[x + 1]', 2)).toBe(3);
  });

  it('normalises LaTeX before evaluating roots and derivatives', () => {
    expect(
      compileExpression('\\frac{1}{x}').derivative('x').evaluate({ x: 2 }),
    ).toBe(-0.25);
    expect(
      compileExpression('e^{2x}').derivative('x').evaluate({ x: 0 }),
    ).toBeCloseTo(2, 12);
    expect(value('\\frac{\\sin(x)}{x}', 1)).toBeCloseTo(Math.sin(1), 12);
  });

  it('reports helpful errors for malformed or unsupported LaTeX', () => {
    expect(() => value('\\frac{1}{2')).toThrow(ExpressionError);
    expect(() => value('\\frac{1}{2')).toThrow(/Missing "}"/);
    expect(() => value('x^{2')).toThrow(/Missing "}"/);
    expect(() => value('\\unknown{x}')).toThrow(/Unsupported LaTeX command/);
    expect(() => value('\\frac{1}')).toThrow(/missing an argument/);
    expect(() => value('x}')).toThrow(/Unexpected "}"/);
    expect(() => value('\\log_{7}(x)')).toThrow(/Unsupported logarithm base/);
  });
});

describe('browser floating-point transparency', () => {
  it('keeps the typeset preview symbolic while evaluation uses IEEE-754 doubles', () => {
    expect(expressionToLatex('sin(pi)')).toBe('\\sin\\left(\\pi\\right)');
    expect(compileExpression('sin(pi)').evaluate()).toBe(Math.sin(Math.PI));
    expect(compileExpression('sin(pi)').evaluate()).not.toBe(0);
    expect(compileExpression('0.1 + 0.2').evaluate()).toBe(0.30000000000000004);
  });

  it('reports floating-point overflow as an expression error', () => {
    expect(() => compileExpression('10^400').evaluate()).toThrow(/non-finite/);
    expect(() => compileExpression('1e308 * 10').evaluate()).toThrow(
      /non-finite/,
    );
  });
});
