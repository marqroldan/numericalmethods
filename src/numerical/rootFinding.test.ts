import { describe, expect, it } from 'vitest';

import {
  bairstow,
  fixedPointIteration,
  muller,
  newtonRaphson,
} from './rootFinding';
import { NumericalError } from './types';

describe('Newton-Raphson', () => {
  it('finds sqrt(2) from x^2 - 2 with an automatic derivative', () => {
    const result = newtonRaphson({
      expression: 'x^2 - 2',
      initialGuess: 2,
      tolerance: 1e-10,
      maxIterations: 50,
    });

    expect(result.converged).toBe(true);
    expect(result.root).toBeCloseTo(Math.SQRT2, 10);
    expect(result.iterations).toBeGreaterThan(0);
    expect(result.history.length).toBe(result.iterations);
    expect(result.history[0].derivative).toBeCloseTo(4, 12);
  });

  it('finds pi as the root of sin(x) and supports trig expressions', () => {
    const result = newtonRaphson({
      expression: 'sin(x)',
      initialGuess: 3,
      tolerance: 1e-10,
      maxIterations: 50,
    });

    expect(result.converged).toBe(true);
    expect(result.root).toBeCloseTo(Math.PI, 10);
    expect(Math.abs(Math.sin(result.root))).toBeLessThan(1e-10);
  });

  it('accepts an explicit derivative expression', () => {
    const result = newtonRaphson({
      expression: 'x^3 - 2x - 5',
      derivative: '3x^2 - 2',
      initialGuess: 2,
      tolerance: 1e-10,
      maxIterations: 50,
    });

    expect(result.converged).toBe(true);
    expect(result.root).toBeCloseTo(2.0945514815423265, 8);
  });

  it('rejects zero derivatives and invalid options', () => {
    expect(() =>
      newtonRaphson({
        expression: 'x^2 + 1',
        initialGuess: 0,
        tolerance: 1e-10,
        maxIterations: 50,
      }),
    ).toThrow(/Derivative is zero/);
    expect(() =>
      newtonRaphson({
        expression: 'x^2 - 2',
        derivative: 'not valid (',
        initialGuess: 1,
        tolerance: 1e-10,
        maxIterations: 50,
      }),
    ).toThrow();
    expect(() =>
      newtonRaphson({
        expression: 'x^2 - 2',
        initialGuess: 1,
        tolerance: 0,
        maxIterations: 50,
      }),
    ).toThrow(/Tolerance/);
    expect(() =>
      newtonRaphson({
        expression: 'x^2 - 2',
        initialGuess: 1,
        tolerance: 1e-8,
        maxIterations: 0,
      }),
    ).toThrow(/Maximum iterations/);
  });
});

describe('fixed-point iteration', () => {
  it('converges to the Dottie number for g(x) = cos(x)', () => {
    const result = fixedPointIteration({
      expression: 'cos(x)',
      initialGuess: 0,
      tolerance: 1e-10,
      maxIterations: 100,
    });

    expect(result.converged).toBe(true);
    expect(result.fixedPoint).toBeCloseTo(0.7390851332151607, 9);
    expect(
      Math.abs(Math.cos(result.fixedPoint) - result.fixedPoint),
    ).toBeLessThan(1e-9);
    expect(result.history.length).toBe(result.iterations);
  });

  it('reports non-convergence within the iteration limit', () => {
    const result = fixedPointIteration({
      expression: '2x',
      initialGuess: 1,
      tolerance: 1e-6,
      maxIterations: 10,
    });

    expect(result.converged).toBe(false);
    expect(result.iterations).toBe(10);
    expect(result.fixedPoint).toBeCloseTo(1024, 8);
  });

  it('validates the initial guess and iteration bounds', () => {
    expect(() =>
      fixedPointIteration({
        expression: 'cos(x)',
        initialGuess: Number.NaN,
        tolerance: 1e-8,
        maxIterations: 10,
      }),
    ).toThrow(/Initial guess/);
    expect(() =>
      fixedPointIteration({
        expression: 'cos(x)',
        initialGuess: 0,
        tolerance: -1,
        maxIterations: 10,
      }),
    ).toThrow(/Tolerance/);
  });
});

describe("Muller's method", () => {
  it('finds a real root of x^2 - 2', () => {
    const result = muller({
      coefficients: '1 0 -2',
      initialGuesses: [1, 1.5, 2],
      tolerance: 1e-10,
      maxIterations: 100,
    });

    expect(result.converged).toBe(true);
    expect(result.root.im).toBeCloseTo(0, 8);
    expect(Math.abs(result.root.re)).toBeCloseTo(Math.SQRT2, 8);
    expect(result.history.length).toBe(result.iterations);
  });

  it('finds complex roots of x^2 + 1', () => {
    const result = muller({
      coefficients: '1 0 1',
      initialGuesses: [0, 1, 2],
      tolerance: 1e-10,
      maxIterations: 100,
    });

    expect(result.converged).toBe(true);
    expect(result.root.re).toBeCloseTo(0, 6);
    expect(Math.abs(result.root.im)).toBeCloseTo(1, 6);
    expect(
      Math.abs(
        result.root.re * result.root.re - result.root.im * result.root.im + 1,
      ),
    ).toBeLessThan(1e-6);
  });

  it('rejects repeated seeds, non-polynomial input, and bad options', () => {
    expect(() =>
      muller({
        coefficients: '1 0 -2',
        initialGuesses: [1, 1, 2],
        tolerance: 1e-8,
        maxIterations: 10,
      }),
    ).toThrow(/distinct/);
    expect(() =>
      muller({
        coefficients: '',
        initialGuesses: [1, 2, 3],
        tolerance: 1e-8,
        maxIterations: 10,
      }),
    ).toThrow(/coefficients are required/);
    expect(() =>
      muller({
        coefficients: '1 0 -2',
        initialGuesses: [1, 2, 3],
        tolerance: 1e-8,
        maxIterations: 0,
      }),
    ).toThrow(/Maximum iterations/);
  });
});

describe("Bairstow's method", () => {
  it('extracts all real roots of a cubic by deflation', () => {
    const result = bairstow({
      coefficients: '1 -6 11 -6',
      initialR: 1,
      initialS: 1,
      tolerance: 1e-10,
      maxIterations: 100,
    });

    expect(result.converged).toBe(true);
    const realRoots = result.roots
      .filter((root) => Math.abs(root.im) < 1e-6)
      .map((root) => root.re)
      .sort((left, right) => left - right);

    expect(realRoots).toHaveLength(3);
    expect(realRoots[0]).toBeCloseTo(1, 6);
    expect(realRoots[1]).toBeCloseTo(2, 6);
    expect(realRoots[2]).toBeCloseTo(3, 6);
    expect(result.factors.length).toBeGreaterThan(0);
  });

  it('extracts a quadratic factor with complex roots', () => {
    const result = bairstow({
      coefficients: '1 0 1 0',
      initialR: 0,
      initialS: -1,
      tolerance: 1e-10,
      maxIterations: 100,
    });

    expect(result.converged).toBe(true);
    expect(result.roots).toHaveLength(3);
    const complexRoots = result.roots.filter((root) => Math.abs(root.im) > 0.5);
    expect(complexRoots).toHaveLength(2);
    expect(Math.abs(complexRoots[0].im)).toBeCloseTo(1, 8);
    expect(complexRoots[0].re).toBeCloseTo(0, 8);
    expect(
      result.roots.some(
        (root) => Math.abs(root.re) < 1e-8 && Math.abs(root.im) < 1e-8,
      ),
    ).toBe(true);
  });

  it('validates polynomial degree, guesses, and options', () => {
    expect(() =>
      bairstow({
        coefficients: '1 2',
        initialR: 0,
        initialS: 0,
        tolerance: 1e-8,
        maxIterations: 10,
      }),
    ).toThrow(/degree at least 2/);
    expect(() =>
      bairstow({
        coefficients: '1 0 1',
        initialR: Number.NaN,
        initialS: 0,
        tolerance: 1e-8,
        maxIterations: 10,
      }),
    ).toThrow(NumericalError);
    expect(() =>
      bairstow({
        coefficients: '1 0 1',
        initialR: 0,
        initialS: -1,
        tolerance: 1e-8,
        maxIterations: 0,
      }),
    ).toThrow(/Maximum iterations/);
  });
});
