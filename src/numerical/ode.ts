import { compileExpression } from './expression';
import { NumericalError } from './types';

export interface ODEPoint {
  step: number;
  x: number;
  y: number;
}

export interface ODEResult {
  finalX: number;
  finalY: number;
  points: ODEPoint[];
}

export interface ShootingIteration {
  iteration: number;
  slope: number;
  yAtB: number;
  error: number;
}

export interface ShootingResult {
  initialSlope: number;
  yAtB: number;
  converged: boolean;
  iterations: number;
  solution: ODEPoint[];
  history: ShootingIteration[];
}

const MAX_STEPS = 10_000;

const validateODEOptions = (options: {
  x0: number;
  y0: number;
  h: number;
  steps: number;
  allowNegativeStep?: boolean;
}) => {
  const { x0, y0, h, steps } = options;

  if (!Number.isFinite(x0) || !Number.isFinite(y0)) {
    throw new NumericalError('Initial x and y values must be finite.');
  }
  if (!Number.isFinite(h) || h === 0) {
    throw new NumericalError('Step size h must be a non-zero finite number.');
  }
  if (!options.allowNegativeStep && h < 0) {
    throw new NumericalError('Step size h must be positive.');
  }
  if (!Number.isInteger(steps) || steps < 1 || steps > MAX_STEPS) {
    throw new NumericalError(
      `Step count must be an integer between 1 and ${MAX_STEPS}.`,
    );
  }
};

/** Explicit Euler method for y' = f(x, y). */
export const eulerMethod = (options: {
  expression: string;
  x0: number;
  y0: number;
  h: number;
  steps: number;
}): ODEResult => {
  validateODEOptions(options);
  const compiled = compileExpression(options.expression, ['x', 'y']);
  const { x0, y0, h, steps } = options;
  let x = x0;
  let y = y0;
  const points: ODEPoint[] = [{ step: 0, x, y }];

  for (let step = 1; step <= steps; step += 1) {
    const slope = compiled.evaluate({ x, y });
    const nextY = y + h * slope;
    const nextX = x + h;
    if (!Number.isFinite(nextX) || !Number.isFinite(nextY)) {
      throw new NumericalError(
        `Euler step ${step} produced a non-finite value.`,
      );
    }
    x = nextX;
    y = nextY;
    points.push({ step, x, y });
  }

  return { finalX: x, finalY: y, points };
};

/** Classical fourth-order Runge-Kutta for y' = f(x, y). */
export const rungeKutta4 = (options: {
  expression: string;
  x0: number;
  y0: number;
  h: number;
  steps: number;
}): ODEResult => {
  validateODEOptions(options);
  const compiled = compileExpression(options.expression, ['x', 'y']);
  const { x0, y0, h, steps } = options;
  let x = x0;
  let y = y0;
  const points: ODEPoint[] = [{ step: 0, x, y }];

  for (let step = 1; step <= steps; step += 1) {
    const k1 = compiled.evaluate({ x, y });
    const k2 = compiled.evaluate({ x: x + h / 2, y: y + (h * k1) / 2 });
    const k3 = compiled.evaluate({ x: x + h / 2, y: y + (h * k2) / 2 });
    const k4 = compiled.evaluate({ x: x + h, y: y + h * k3 });
    const nextY = y + (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
    const nextX = x + h;
    if (!Number.isFinite(nextX) || !Number.isFinite(nextY)) {
      throw new NumericalError(
        `Runge-Kutta step ${step} produced a non-finite value.`,
      );
    }
    x = nextX;
    y = nextY;
    points.push({ step, x, y });
  }

  return { finalX: x, finalY: y, points };
};

const integrateShooting = (
  evaluate: (x: number, y: number, yp: number) => number,
  a: number,
  b: number,
  alpha: number,
  slope: number,
  steps: number,
): { yAtB: number; points: ODEPoint[] } => {
  const h = (b - a) / steps;
  let x = a;
  let y = alpha;
  let yp = slope;
  const points: ODEPoint[] = [{ step: 0, x, y }];

  for (let step = 1; step <= steps; step += 1) {
    const k1y = yp;
    const k1z = evaluate(x, y, yp);
    const k2y = yp + (h * k1z) / 2;
    const k2z = evaluate(x + h / 2, y + (h * k1y) / 2, yp + (h * k1z) / 2);
    const k3y = yp + (h * k2z) / 2;
    const k3z = evaluate(x + h / 2, y + (h * k2y) / 2, yp + (h * k2z) / 2);
    const k4y = yp + h * k3z;
    const k4z = evaluate(x + h, y + h * k3y, yp + h * k3z);
    const nextY = y + (h / 6) * (k1y + 2 * k2y + 2 * k3y + k4y);
    const nextYp = yp + (h / 6) * (k1z + 2 * k2z + 2 * k3z + k4z);
    const nextX = x + h;

    if (
      !Number.isFinite(nextX) ||
      !Number.isFinite(nextY) ||
      !Number.isFinite(nextYp)
    ) {
      throw new NumericalError(
        `Shooting step ${step} produced a non-finite value.`,
      );
    }

    x = nextX;
    y = nextY;
    yp = nextYp;
    points.push({ step, x, y });
  }

  return { yAtB: y, points };
};

/**
 * Shooting method for y'' = f(x, y, y'), with Dirichlet boundaries
 * y(a) = alpha and y(b) = beta. The unknown initial slope is found by the
 * secant method.
 */
export const shootingMethod = (options: {
  expression: string;
  a: number;
  b: number;
  alpha: number;
  beta: number;
  steps: number;
  tolerance?: number;
  maxIterations?: number;
  initialSlope1?: number;
  initialSlope2?: number;
}): ShootingResult => {
  const { a, b, alpha, beta, steps } = options;
  const tolerance = options.tolerance ?? 1e-8;
  const maxIterations = options.maxIterations ?? 50;

  if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a) {
    throw new NumericalError('Shooting interval requires finite a < b.');
  }
  if (!Number.isFinite(alpha) || !Number.isFinite(beta)) {
    throw new NumericalError('Boundary values alpha and beta must be finite.');
  }
  if (!Number.isInteger(steps) || steps < 2 || steps > MAX_STEPS) {
    throw new NumericalError(
      `Step count must be an integer between 2 and ${MAX_STEPS}.`,
    );
  }
  if (!Number.isFinite(tolerance) || tolerance <= 0) {
    throw new NumericalError('Tolerance must be a positive finite number.');
  }
  if (
    !Number.isInteger(maxIterations) ||
    maxIterations < 1 ||
    maxIterations > 500
  ) {
    throw new NumericalError(
      'Maximum iterations must be an integer between 1 and 500.',
    );
  }

  const compiled = compileExpression(options.expression, ['x', 'y', 'yp']);
  const evaluate = (x: number, y: number, yp: number): number =>
    compiled.evaluate({ x, y, yp });
  const defaultSlope = (beta - alpha) / (b - a);
  const slope1 = options.initialSlope1 ?? defaultSlope;
  const slope2 = options.initialSlope2 ?? defaultSlope + 1;

  if (!Number.isFinite(slope1) || !Number.isFinite(slope2)) {
    throw new NumericalError('Initial slope guesses must be finite.');
  }
  if (slope1 === slope2) {
    throw new NumericalError(
      'Shooting needs two distinct initial slope guesses.',
    );
  }

  const integrate = (slope: number) =>
    integrateShooting(evaluate, a, b, alpha, slope, steps);
  let previousSlope = slope1;
  let currentSlope = slope2;
  let previous = integrate(previousSlope);
  let current = integrate(currentSlope);
  const history: ShootingIteration[] = [];
  let converged = false;

  for (let iteration = 1; iteration <= maxIterations; iteration += 1) {
    const error = current.yAtB - beta;
    history.push({
      iteration,
      slope: currentSlope,
      yAtB: current.yAtB,
      error,
    });

    if (Math.abs(error) <= tolerance) {
      converged = true;
      break;
    }

    const previousError = previous.yAtB - beta;
    const denominator = error - previousError;

    if (Math.abs(denominator) <= Number.EPSILON) {
      throw new NumericalError(
        'Shooting secant iteration stalled because two consecutive residuals are equal.',
      );
    }

    const nextSlope =
      currentSlope - (error * (currentSlope - previousSlope)) / denominator;

    if (!Number.isFinite(nextSlope)) {
      throw new NumericalError('Shooting method produced a non-finite slope.');
    }

    previousSlope = currentSlope;
    previous = current;
    currentSlope = nextSlope;
    current = integrate(currentSlope);
  }

  return {
    initialSlope: currentSlope,
    yAtB: current.yAtB,
    converged,
    iterations: history.length,
    solution: current.points,
    history,
  };
};
