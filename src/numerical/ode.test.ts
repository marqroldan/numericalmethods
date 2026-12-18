import { describe, expect, it } from 'vitest';

import { eulerMethod, rungeKutta4, shootingMethod } from './ode';

describe('Euler method', () => {
  it("integrates y' = y with a known exact solution", () => {
    const result = eulerMethod({
      expression: 'y',
      x0: 0,
      y0: 1,
      h: 0.1,
      steps: 10,
    });

    expect(result.finalX).toBeCloseTo(1, 12);
    expect(result.finalY).toBeCloseTo(1.1 ** 10, 10);
    expect(result.points).toHaveLength(11);
    expect(result.points[10].x).toBeCloseTo(1, 12);
    expect(result.points[10].y).toBeCloseTo(2.5937424601, 8);
  });

  it('supports x-dependent slopes', () => {
    const result = eulerMethod({
      expression: 'x + y',
      x0: 0,
      y0: 1,
      h: 0.05,
      steps: 20,
    });

    expect(result.finalX).toBeCloseTo(1, 12);
    expect(Number.isFinite(result.finalY)).toBe(true);
  });

  it('validates ODE options and expressions', () => {
    expect(() =>
      eulerMethod({ expression: 'y', x0: 0, y0: 1, h: 0, steps: 10 }),
    ).toThrow(/Step size/);
    expect(() =>
      eulerMethod({ expression: 'y', x0: 0, y0: 1, h: -0.1, steps: 10 }),
    ).toThrow(/positive/);
    expect(() =>
      eulerMethod({ expression: 'y', x0: 0, y0: 1, h: 0.1, steps: 0 }),
    ).toThrow(/Step count/);
    expect(() =>
      eulerMethod({ expression: 'unknown(x)', x0: 0, y0: 1, h: 0.1, steps: 2 }),
    ).toThrow();
  });
});

describe('fourth-order Runge-Kutta', () => {
  it("integrates y' = y to e with high accuracy", () => {
    const result = rungeKutta4({
      expression: 'y',
      x0: 0,
      y0: 1,
      h: 0.05,
      steps: 20,
    });

    expect(result.finalX).toBeCloseTo(1, 12);
    expect(result.finalY).toBeCloseTo(Math.E, 5);
    expect(result.points).toHaveLength(21);
    expect(result.points[20].y).toBe(result.finalY);
  });

  it('handles a nonlinear expression', () => {
    const result = rungeKutta4({
      expression: 'x + sin(y)',
      x0: 0,
      y0: 0,
      h: 0.05,
      steps: 10,
    });

    expect(result.finalX).toBeCloseTo(0.5, 12);
    expect(Math.abs(result.finalY)).toBeLessThan(1);
  });

  it('rejects invalid step counts and non-finite starts', () => {
    expect(() =>
      rungeKutta4({ expression: 'y', x0: 0, y0: 1, h: 0.1, steps: 10001 }),
    ).toThrow(/Step count/);
    expect(() =>
      rungeKutta4({ expression: 'y', x0: Number.NaN, y0: 1, h: 0.1, steps: 2 }),
    ).toThrow(/finite/);
  });
});

describe('shooting method for boundary-value problems', () => {
  it("solves y'' = -y with y(0) = 0, y(pi/2) = 1", () => {
    const result = shootingMethod({
      expression: '-y',
      a: 0,
      b: Math.PI / 2,
      alpha: 0,
      beta: 1,
      steps: 200,
      tolerance: 1e-8,
      maxIterations: 50,
    });

    expect(result.converged).toBe(true);
    expect(result.initialSlope).toBeCloseTo(1, 6);
    expect(result.yAtB).toBeCloseTo(1, 7);
    expect(result.solution).toHaveLength(201);
    const midpoint = result.solution[100];
    expect(midpoint.x).toBeCloseTo(Math.PI / 4, 6);
    expect(midpoint.y).toBeCloseTo(Math.SQRT1_2, 4);
  });

  it('solves a linear boundary-value problem exactly', () => {
    const result = shootingMethod({
      expression: '0',
      a: 0,
      b: 1,
      alpha: 0,
      beta: 2,
      steps: 20,
      tolerance: 1e-10,
      maxIterations: 20,
    });

    expect(result.converged).toBe(true);
    expect(result.initialSlope).toBeCloseTo(2, 8);
    expect(result.yAtB).toBeCloseTo(2, 8);
    expect(result.solution[10].y).toBeCloseTo(1, 6);
  });

  it('supports explicit initial slope guesses and validates options', () => {
    const result = shootingMethod({
      expression: '-y',
      a: 0,
      b: Math.PI / 2,
      alpha: 0,
      beta: 1,
      steps: 100,
      tolerance: 1e-8,
      maxIterations: 30,
      initialSlope1: 0.5,
      initialSlope2: 1.5,
    });
    expect(result.converged).toBe(true);
    expect(result.initialSlope).toBeCloseTo(1, 5);

    expect(() =>
      shootingMethod({
        expression: '-y',
        a: 1,
        b: 1,
        alpha: 0,
        beta: 1,
        steps: 10,
      }),
    ).toThrow(/a < b/);
    expect(() =>
      shootingMethod({
        expression: '-y',
        a: 0,
        b: 1,
        alpha: 0,
        beta: 1,
        steps: 1,
      }),
    ).toThrow(/Step count/);
    expect(() =>
      shootingMethod({
        expression: '-y',
        a: 0,
        b: 1,
        alpha: 0,
        beta: 1,
        steps: 10,
        initialSlope1: 1,
        initialSlope2: 1,
      }),
    ).toThrow(/distinct/);
    expect(() =>
      shootingMethod({
        expression: 'bad(',
        a: 0,
        b: 1,
        alpha: 0,
        beta: 1,
        steps: 10,
      }),
    ).toThrow();
  });
});
