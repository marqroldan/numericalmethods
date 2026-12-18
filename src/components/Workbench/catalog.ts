import {
  bairstow,
  backwardDividedDifference,
  centeredDividedDifference,
  eulerMethod,
  fixedPointIteration,
  formatNumber,
  formatVector,
  forwardDividedDifference,
  gaussJacobi,
  gaussSeidel,
  lagrangeInterpolation,
  leastSquaresLinear,
  luSolve,
  monteCarloIntegration,
  muller,
  newtonDividedDifference,
  newtonRaphson,
  parseMatrix,
  parseNumberList,
  parseNumericTable,
  polynomialRegression,
  powerIteration,
  requireInteger,
  requireNumber,
  residualNorm,
  richardsonExtrapolation,
  rombergIntegration,
  rungeKutta4,
  shootingMethod,
  simpson13Multiple,
  simpson13Single,
  simpson38Multiple,
  simpson38Single,
  trapezoidalMultiple,
  trapezoidalSingle,
} from '@Numerical';
import type {
  ComplexNumber,
  DataPoint,
  IntegrationPoint,
  NumericalTable,
} from '@Numerical';

import type { FamilyDefinition, MethodDefinition } from './types';

const MAX_DISPLAY_ROWS = 200;

const textOf = (values: Record<string, string>, name: string): string =>
  values[name] ?? '';

const numberField = (
  values: Record<string, string>,
  name: string,
  label: string,
): number => requireNumber(textOf(values, name), label);

const optionalNumberField = (
  values: Record<string, string>,
  name: string,
  label: string,
): number | undefined => {
  const raw = textOf(values, name).trim();
  return raw ? requireNumber(raw, label) : undefined;
};

function limitRows<T>(rows: T[], notes: string[]): T[] {
  if (rows.length <= MAX_DISPLAY_ROWS) return rows;
  notes.push(
    `Showing the first ${MAX_DISPLAY_ROWS} of ${rows.length} rows to keep rendering responsive.`,
  );
  return rows.slice(0, MAX_DISPLAY_ROWS);
}

const pointRows = (
  points: IntegrationPoint[],
  notes: string[],
): Array<Array<string | number>> =>
  limitRows(
    points.map((point, index) => [
      index,
      formatNumber(point.x, 8),
      formatNumber(point.f, 8),
    ]),
    notes,
  );

const pointColumns = ['i', 'x', 'f(x)'];

const formatComplex = (value: ComplexNumber, digits = 8): string => {
  const real = Math.abs(value.re) < 1e-10 ? 0 : value.re;
  const imaginary = Math.abs(value.im) < 1e-10 ? 0 : value.im;

  if (imaginary === 0) return formatNumber(real, digits);
  if (real === 0) return `${formatNumber(imaginary, digits)}i`;
  return `${formatNumber(real, digits)} ${imaginary < 0 ? '-' : '+'} ${formatNumber(Math.abs(imaginary), digits)}i`;
};

const parsePoints = (raw: string): DataPoint[] => {
  const rows = parseNumericTable(raw, 'Data points', 2);
  return rows.map((row) => ({ x: row[0], y: row[1] }));
};

const parseOptionalVector = (
  raw: string,
  label: string,
): number[] | undefined => {
  const text = raw.trim();
  return text ? parseNumberList(text, label) : undefined;
};

const matrixTable = (title: string, matrix: number[][]): NumericalTable => ({
  title,
  columns: [
    'row',
    ...matrix[0].map((_, columnIndex) => `col ${columnIndex + 1}`),
  ],
  rows: matrix.map((row, rowIndex) => [
    `R${rowIndex + 1}`,
    ...row.map((value) => formatNumber(value, 8)),
  ]),
});

const singleIntegrationFields = (expression: string, a: string, b: string) => [
  {
    name: 'expression',
    label: 'f(x)',
    defaultValue: expression,
    wide: true,
  },
  { name: 'a', label: 'Lower limit a', defaultValue: a },
  { name: 'b', label: 'Upper limit b', defaultValue: b },
];

export const FAMILIES: FamilyDefinition[] = [
  {
    id: 'root',
    label: 'Root Finders',
    blurb:
      'Expression-based root finding with trig support, complex roots, and automatic derivatives.',
  },
  {
    id: 'integration',
    label: 'Integration',
    blurb:
      'Trapezoidal, Simpson 1/3 and 3/8 rules (single and composite), Romberg, and seeded Monte Carlo.',
  },
  {
    id: 'differentiation',
    label: 'Differentiation',
    blurb:
      'Forward, backward, and centered divided differences plus Richardson extrapolation.',
  },
  {
    id: 'interpolation',
    label: 'Interpolation & Regression',
    blurb:
      'Lagrange and Newton interpolating polynomials, least-squares line, and polynomial regression.',
  },
  {
    id: 'linearSystems',
    label: 'Linear Systems',
    blurb:
      'LU decomposition with partial pivoting, Gauss-Jacobi, and Gauss-Seidel iteration.',
  },
  {
    id: 'ode',
    label: 'ODEs & Eigenvalues',
    blurb:
      'Euler, Runge-Kutta 4, boundary-value shooting, and power iteration for eigenvalues.',
  },
];

export const METHODS: MethodDefinition[] = [
  // ------------------------------------------------------------------ roots
  {
    id: 'newton-raphson',
    family: 'root',
    label: "Newton-Raphson (Newton's Method)",
    description:
      "Iterates x_(k+1) = x_k - f(x_k)/f'(x_k) from one initial guess. Leave the derivative blank for automatic symbolic differentiation of sin/cos/tan/exp/log/roots and polynomials.",
    fields: [
      {
        name: 'expression',
        label: 'f(x)',
        defaultValue: 'x^2 - 2',
        wide: true,
        helper:
          'Trig, exponentials, logs, roots, and implicit multiplication (2x) are supported.',
      },
      {
        name: 'derivative',
        label: "f'(x) (optional)",
        defaultValue: '',
        wide: true,
        placeholder: 'Leave blank to differentiate f(x) automatically',
      },
      { name: 'initialGuess', label: 'Initial guess x0', defaultValue: '1.5' },
      { name: 'tolerance', label: 'Tolerance', defaultValue: '0.00000001' },
      {
        name: 'maxIterations',
        label: 'Maximum iterations',
        defaultValue: '50',
      },
    ],
    run: (values) => {
      const result = newtonRaphson({
        expression: textOf(values, 'expression'),
        derivative: textOf(values, 'derivative'),
        initialGuess: numberField(values, 'initialGuess', 'Initial guess'),
        tolerance: numberField(values, 'tolerance', 'Tolerance'),
        maxIterations: requireInteger(
          textOf(values, 'maxIterations'),
          'Maximum iterations',
          { min: 1, max: 1000 },
        ),
      });
      return {
        summary: [
          { label: 'Root', value: formatNumber(result.root, 10) },
          { label: 'Iterations', value: String(result.iterations) },
          { label: 'Converged', value: result.converged ? 'Yes' : 'No' },
        ],
        tables: [
          {
            title: 'Iteration history',
            columns: ['k', 'x_k', 'f(x_k)', "f'(x_k)", 'x_(k+1)', '|Δx|'],
            rows: result.history.map((item) => [
              item.iteration,
              formatNumber(item.x, 10),
              formatNumber(item.f, 10),
              formatNumber(item.derivative, 10),
              formatNumber(item.nextX, 10),
              formatNumber(item.step, 10),
            ]),
          },
        ],
        notes: result.converged
          ? []
          : ['Newton-Raphson did not converge within the iteration limit.'],
      };
    },
  },
  {
    id: 'fixed-point',
    family: 'root',
    label: 'Fixed-Point Iteration (MOSS)',
    description:
      'Repeatedly applies x_(k+1) = g(x_k) until the change is within tolerance. Convergence depends on the choice of g and a suitable starting value.',
    fields: [
      {
        name: 'expression',
        label: 'g(x)',
        defaultValue: 'cos(x)',
        wide: true,
        helper: 'The iteration seeks x = g(x).',
      },
      { name: 'initialGuess', label: 'Initial guess x0', defaultValue: '0' },
      { name: 'tolerance', label: 'Tolerance', defaultValue: '0.00000001' },
      {
        name: 'maxIterations',
        label: 'Maximum iterations',
        defaultValue: '100',
      },
    ],
    run: (values) => {
      const result = fixedPointIteration({
        expression: textOf(values, 'expression'),
        initialGuess: numberField(values, 'initialGuess', 'Initial guess'),
        tolerance: numberField(values, 'tolerance', 'Tolerance'),
        maxIterations: requireInteger(
          textOf(values, 'maxIterations'),
          'Maximum iterations',
          { min: 1, max: 1000 },
        ),
      });
      const lastHistory = result.history[result.history.length - 1];
      return {
        summary: [
          { label: 'Fixed point', value: formatNumber(result.fixedPoint, 10) },
          { label: 'Iterations', value: String(result.iterations) },
          { label: 'Converged', value: result.converged ? 'Yes' : 'No' },
          {
            label: 'Last step',
            value: formatNumber(lastHistory ? lastHistory.step : 0, 10),
          },
        ],
        tables: [
          {
            title: 'Iteration history',
            columns: ['k', 'x_k', 'g(x_k)', '|x_(k+1) - x_k|'],
            rows: result.history.map((item) => [
              item.iteration,
              formatNumber(item.x, 10),
              formatNumber(item.nextX, 10),
              formatNumber(item.step, 10),
            ]),
          },
        ],
        notes: result.converged
          ? []
          : [
              'Fixed-point iteration did not converge within the iteration limit.',
            ],
      };
    },
  },
  {
    id: 'muller',
    family: 'root',
    label: "Muller's Method",
    description:
      'Uses quadratic interpolation through three approximations to find a real or complex root of a real-coefficient polynomial.',
    fields: [
      {
        name: 'coefficients',
        label: 'Polynomial coefficients (highest degree first)',
        defaultValue: '1 0 -2',
        wide: true,
        helper: 'For x^2 - 2 enter: 1 0 -2',
      },
      { name: 'guess0', label: 'Initial guess x0', defaultValue: '1' },
      { name: 'guess1', label: 'Initial guess x1', defaultValue: '1.5' },
      { name: 'guess2', label: 'Initial guess x2', defaultValue: '2' },
      { name: 'tolerance', label: 'Tolerance', defaultValue: '0.00000001' },
      {
        name: 'maxIterations',
        label: 'Maximum iterations',
        defaultValue: '100',
      },
    ],
    run: (values) => {
      const result = muller({
        coefficients: textOf(values, 'coefficients'),
        initialGuesses: [
          numberField(values, 'guess0', 'x0'),
          numberField(values, 'guess1', 'x1'),
          numberField(values, 'guess2', 'x2'),
        ],
        tolerance: numberField(values, 'tolerance', 'Tolerance'),
        maxIterations: requireInteger(
          textOf(values, 'maxIterations'),
          'Maximum iterations',
          { min: 1, max: 1000 },
        ),
      });
      return {
        summary: [
          { label: 'Root', value: formatComplex(result.root, 10) },
          {
            label: 'Imaginary part',
            value: formatNumber(
              Math.abs(result.root.im) < 1e-10 ? 0 : result.root.im,
              10,
            ),
          },
          { label: 'Iterations', value: String(result.iterations) },
          { label: 'Converged', value: result.converged ? 'Yes' : 'No' },
        ],
        tables: [
          {
            title: 'Iteration history',
            columns: ['k', 'Re(x_k)', 'Im(x_k)', '|f(x_k)|', '|Δx|'],
            rows: result.history.map((item) => [
              item.iteration,
              formatNumber(item.x.re, 10),
              formatNumber(item.x.im, 10),
              formatNumber(Math.hypot(item.f.re, item.f.im), 10),
              formatNumber(item.step, 10),
            ]),
          },
        ],
        notes: result.converged
          ? []
          : ["Muller's method did not converge within the iteration limit."],
      };
    },
  },
  {
    id: 'bairstow',
    family: 'root',
    label: "Bairstow's Method",
    description:
      'Repeatedly extracts quadratic factors x^2 - r*x - s from a polynomial and deflates the quotient to recover all real and complex roots.',
    fields: [
      {
        name: 'coefficients',
        label: 'Polynomial coefficients (highest degree first)',
        defaultValue: '1 -6 11 -6',
        wide: true,
        helper: 'Default factors as (x-1)(x-2)(x-3).',
      },
      { name: 'initialR', label: 'Initial r', defaultValue: '1' },
      { name: 'initialS', label: 'Initial s', defaultValue: '1' },
      { name: 'tolerance', label: 'Tolerance', defaultValue: '0.00000001' },
      {
        name: 'maxIterations',
        label: 'Maximum iterations',
        defaultValue: '100',
      },
    ],
    run: (values) => {
      const result = bairstow({
        coefficients: textOf(values, 'coefficients'),
        initialR: numberField(values, 'initialR', 'Initial r'),
        initialS: numberField(values, 'initialS', 'Initial s'),
        tolerance: numberField(values, 'tolerance', 'Tolerance'),
        maxIterations: requireInteger(
          textOf(values, 'maxIterations'),
          'Maximum iterations',
          { min: 1, max: 1000 },
        ),
      });
      const notes = result.converged
        ? []
        : ["Bairstow's method did not converge for every quadratic factor."];
      return {
        summary: [
          {
            label: 'Roots',
            value: result.roots
              .map((root) => formatComplex(root, 8))
              .join('; '),
          },
          { label: 'Quadratic factors', value: String(result.factors.length) },
          { label: 'Iterations', value: String(result.iterations) },
          { label: 'Converged', value: result.converged ? 'Yes' : 'No' },
        ],
        tables: [
          {
            title: 'Recovered roots',
            columns: ['#', 'Real part', 'Imaginary part', 'Value'],
            rows: result.roots.map((root, index) => [
              index + 1,
              formatNumber(root.re, 10),
              formatNumber(root.im, 10),
              formatComplex(root, 8),
            ]),
          },
          {
            title: 'Quadratic factors',
            columns: ['Factor', 'r', 's', 'Root 1', 'Root 2'],
            rows: result.factors.map((factor, index) => [
              index + 1,
              formatNumber(factor.r, 10),
              formatNumber(factor.s, 10),
              formatComplex(factor.roots[0], 8),
              formatComplex(factor.roots[1], 8),
            ]),
          },
        ],
        notes,
      };
    },
  },

  // ------------------------------------------------------------- integration
  {
    id: 'trapezoidal',
    family: 'integration',
    label: 'Trapezoidal Rule',
    description:
      'Single-application trapezoidal approximation of the integral of f(x) on [a, b].',
    fields: singleIntegrationFields('x^2', '0', '1'),
    run: (values) => {
      const result = trapezoidalSingle({
        expression: textOf(values, 'expression'),
        a: numberField(values, 'a', 'Lower limit a'),
        b: numberField(values, 'b', 'Upper limit b'),
      });
      const notes: string[] = [];
      return {
        summary: [
          {
            label: 'Approximation',
            value: formatNumber(result.approximation, 10),
          },
          { label: 'Step h', value: formatNumber(result.h, 10) },
        ],
        tables: [
          {
            title: 'Evaluation points',
            columns: pointColumns,
            rows: pointRows(result.points, notes),
          },
        ],
        notes,
      };
    },
  },
  {
    id: 'trapezoidal-multiple',
    family: 'integration',
    label: 'Multiple-Application Trapezoidal Rule',
    description:
      'Composite trapezoidal approximation using n subintervals of equal width.',
    fields: [
      ...singleIntegrationFields('x^2', '0', '1'),
      { name: 'n', label: 'Subintervals n', defaultValue: '4' },
    ],
    run: (values) => {
      const result = trapezoidalMultiple({
        expression: textOf(values, 'expression'),
        a: numberField(values, 'a', 'Lower limit a'),
        b: numberField(values, 'b', 'Upper limit b'),
        n: requireInteger(textOf(values, 'n'), 'Subintervals n', {
          min: 1,
          max: 100000,
        }),
      });
      const notes: string[] = [];
      return {
        summary: [
          {
            label: 'Approximation',
            value: formatNumber(result.approximation, 10),
          },
          { label: 'Step h', value: formatNumber(result.h, 10) },
          { label: 'Subintervals', value: String(result.n) },
        ],
        tables: [
          {
            title: 'Evaluation points',
            columns: pointColumns,
            rows: pointRows(result.points, notes),
          },
        ],
        notes,
      };
    },
  },
  {
    id: 'simpson13',
    family: 'integration',
    label: "Simpson's 1/3 Rule",
    description:
      'Single-application Simpson 1/3 rule using three equally spaced points.',
    fields: singleIntegrationFields('x^2', '0', '1'),
    run: (values) => {
      const result = simpson13Single({
        expression: textOf(values, 'expression'),
        a: numberField(values, 'a', 'Lower limit a'),
        b: numberField(values, 'b', 'Upper limit b'),
      });
      const notes: string[] = [];
      return {
        summary: [
          {
            label: 'Approximation',
            value: formatNumber(result.approximation, 10),
          },
          { label: 'Step h', value: formatNumber(result.h, 10) },
        ],
        tables: [
          {
            title: 'Evaluation points',
            columns: pointColumns,
            rows: pointRows(result.points, notes),
          },
        ],
        notes,
      };
    },
  },
  {
    id: 'simpson13-multiple',
    family: 'integration',
    label: "Multiple-Application Simpson's 1/3 Rule",
    description:
      'Composite Simpson 1/3 rule on n subintervals; n must be an even positive integer.',
    fields: [
      ...singleIntegrationFields('sin(x)', '0', '3.141592653589793'),
      { name: 'n', label: 'Subintervals n (even)', defaultValue: '10' },
    ],
    run: (values) => {
      const result = simpson13Multiple({
        expression: textOf(values, 'expression'),
        a: numberField(values, 'a', 'Lower limit a'),
        b: numberField(values, 'b', 'Upper limit b'),
        n: requireInteger(textOf(values, 'n'), 'Subintervals n', {
          min: 2,
          max: 100000,
          multipleOf: 2,
        }),
      });
      const notes: string[] = [];
      return {
        summary: [
          {
            label: 'Approximation',
            value: formatNumber(result.approximation, 10),
          },
          { label: 'Step h', value: formatNumber(result.h, 10) },
          { label: 'Subintervals', value: String(result.n) },
        ],
        tables: [
          {
            title: 'Evaluation points',
            columns: pointColumns,
            rows: pointRows(result.points, notes),
          },
        ],
        notes,
      };
    },
  },
  {
    id: 'simpson38',
    family: 'integration',
    label: "Simpson's 3/8 Rule",
    description:
      'Single-application Simpson 3/8 rule using four equally spaced points.',
    fields: singleIntegrationFields('x^2', '0', '1'),
    run: (values) => {
      const result = simpson38Single({
        expression: textOf(values, 'expression'),
        a: numberField(values, 'a', 'Lower limit a'),
        b: numberField(values, 'b', 'Upper limit b'),
      });
      const notes: string[] = [];
      return {
        summary: [
          {
            label: 'Approximation',
            value: formatNumber(result.approximation, 10),
          },
          { label: 'Step h', value: formatNumber(result.h, 10) },
        ],
        tables: [
          {
            title: 'Evaluation points',
            columns: pointColumns,
            rows: pointRows(result.points, notes),
          },
        ],
        notes,
      };
    },
  },
  {
    id: 'simpson38-multiple',
    family: 'integration',
    label: "Multiple-Application Simpson's 3/8 Rule",
    description:
      'Composite Simpson 3/8 rule on n subintervals; n must be a positive multiple of 3.',
    fields: [
      ...singleIntegrationFields('x^3', '0', '2'),
      { name: 'n', label: 'Subintervals n (multiple of 3)', defaultValue: '6' },
    ],
    run: (values) => {
      const result = simpson38Multiple({
        expression: textOf(values, 'expression'),
        a: numberField(values, 'a', 'Lower limit a'),
        b: numberField(values, 'b', 'Upper limit b'),
        n: requireInteger(textOf(values, 'n'), 'Subintervals n', {
          min: 3,
          max: 100000,
          multipleOf: 3,
        }),
      });
      const notes: string[] = [];
      return {
        summary: [
          {
            label: 'Approximation',
            value: formatNumber(result.approximation, 10),
          },
          { label: 'Step h', value: formatNumber(result.h, 10) },
          { label: 'Subintervals', value: String(result.n) },
        ],
        tables: [
          {
            title: 'Evaluation points',
            columns: pointColumns,
            rows: pointRows(result.points, notes),
          },
        ],
        notes,
      };
    },
  },
  {
    id: 'romberg',
    family: 'integration',
    label: 'Romberg Integration',
    description:
      'Romberg extrapolation of the composite trapezoidal rule, building a triangular extrapolation table until the diagonal converges.',
    fields: [
      ...singleIntegrationFields('sin(x)', '0', '3.141592653589793'),
      { name: 'levels', label: 'Maximum levels', defaultValue: '6' },
      { name: 'tolerance', label: 'Tolerance', defaultValue: '0.000000001' },
    ],
    run: (values) => {
      const a = numberField(values, 'a', 'Lower limit a');
      const b = numberField(values, 'b', 'Upper limit b');
      const result = rombergIntegration({
        expression: textOf(values, 'expression'),
        a,
        b,
        levels: requireInteger(textOf(values, 'levels'), 'Levels', {
          min: 1,
          max: 16,
        }),
        tolerance: numberField(values, 'tolerance', 'Tolerance'),
      });
      const columnCount = result.table.length;
      return {
        summary: [
          {
            label: 'Approximation',
            value: formatNumber(result.approximation, 12),
          },
          { label: 'Levels used', value: String(result.levelsUsed) },
          { label: 'Converged', value: result.converged ? 'Yes' : 'No' },
        ],
        tables: [
          {
            title: 'Romberg table',
            columns: [
              'k',
              'h',
              ...Array.from(
                { length: columnCount },
                (_, index) => `R(k,${index})`,
              ),
            ],
            rows: result.table.map((row, level) => [
              level,
              formatNumber((b - a) / 2 ** level, 8),
              ...Array.from({ length: columnCount }, (_, column) =>
                column <= level ? formatNumber(row[column], 12) : '',
              ),
            ]),
          },
        ],
        notes: result.converged
          ? []
          : [
              'Romberg integration reached the maximum number of levels without meeting the tolerance.',
            ],
      };
    },
  },
  {
    id: 'monte-carlo',
    family: 'integration',
    label: 'Monte Carlo Integration',
    description:
      'Seeded Monte Carlo estimate of the integral over [a, b]. The seed makes the sample reproducible.',
    fields: [
      ...singleIntegrationFields('x^2', '0', '1'),
      { name: 'samples', label: 'Samples', defaultValue: '100000' },
      { name: 'seed', label: 'Random seed', defaultValue: '12345' },
    ],
    run: (values) => {
      const result = monteCarloIntegration({
        expression: textOf(values, 'expression'),
        a: numberField(values, 'a', 'Lower limit a'),
        b: numberField(values, 'b', 'Upper limit b'),
        samples: requireInteger(textOf(values, 'samples'), 'Samples', {
          min: 1,
          max: 1000000,
        }),
        seed: requireInteger(textOf(values, 'seed'), 'Seed'),
      });
      return {
        summary: [
          { label: 'Estimate', value: formatNumber(result.approximation, 10) },
          {
            label: 'Standard error',
            value: formatNumber(result.standardError, 10),
          },
          {
            label: '95% confidence interval',
            value: `[${formatNumber(result.confidenceInterval95[0], 8)}, ${formatNumber(result.confidenceInterval95[1], 8)}]`,
          },
          { label: 'Samples', value: String(result.samples) },
          { label: 'Seed', value: String(result.seed) },
        ],
        tables: [
          {
            title: 'Sample preview',
            columns: ['sample', 'u', 'x', 'f(x)'],
            rows: result.preview.map((point) => [
              point.sample,
              formatNumber(point.u, 8),
              formatNumber(point.x, 8),
              formatNumber(point.f, 8),
            ]),
          },
        ],
        notes:
          result.preview.length < result.samples
            ? [
                `Showing the first ${result.preview.length} of ${result.samples} samples.`,
              ]
            : [],
      };
    },
  },

  // ----------------------------------------------------------- differentiation
  {
    id: 'forward-difference',
    family: 'differentiation',
    label: 'Forward Divided Difference',
    description:
      'Forward difference quotient [f(x+h) - f(x)] / h, a first-order derivative approximation.',
    fields: [
      { name: 'expression', label: 'f(x)', defaultValue: 'sin(x)', wide: true },
      { name: 'x', label: 'Evaluation point x', defaultValue: '1' },
      { name: 'h', label: 'Step size h', defaultValue: '0.001' },
    ],
    run: (values) => {
      const result = forwardDividedDifference({
        expression: textOf(values, 'expression'),
        x: numberField(values, 'x', 'Evaluation point x'),
        h: numberField(values, 'h', 'Step size h'),
      });
      const notes: string[] = [];
      return {
        summary: [
          {
            label: "Approximation of f'(x)",
            value: formatNumber(result.approximation, 10),
          },
          { label: 'Step h', value: formatNumber(result.h, 10) },
        ],
        tables: [
          {
            title: 'Evaluation points',
            columns: pointColumns,
            rows: pointRows(
              result.evaluations.map((item) => ({ x: item.x, f: item.f })),
              notes,
            ),
          },
        ],
        notes,
      };
    },
  },
  {
    id: 'backward-difference',
    family: 'differentiation',
    label: 'Backward Divided Difference',
    description:
      'Backward difference quotient [f(x) - f(x-h)] / h, a first-order derivative approximation.',
    fields: [
      { name: 'expression', label: 'f(x)', defaultValue: 'sin(x)', wide: true },
      { name: 'x', label: 'Evaluation point x', defaultValue: '1' },
      { name: 'h', label: 'Step size h', defaultValue: '0.001' },
    ],
    run: (values) => {
      const result = backwardDividedDifference({
        expression: textOf(values, 'expression'),
        x: numberField(values, 'x', 'Evaluation point x'),
        h: numberField(values, 'h', 'Step size h'),
      });
      const notes: string[] = [];
      return {
        summary: [
          {
            label: "Approximation of f'(x)",
            value: formatNumber(result.approximation, 10),
          },
          { label: 'Step h', value: formatNumber(result.h, 10) },
        ],
        tables: [
          {
            title: 'Evaluation points',
            columns: pointColumns,
            rows: pointRows(
              result.evaluations.map((item) => ({ x: item.x, f: item.f })),
              notes,
            ),
          },
        ],
        notes,
      };
    },
  },
  {
    id: 'centered-difference',
    family: 'differentiation',
    label: 'Centered Divided Difference',
    description:
      'Centered difference quotient [f(x+h) - f(x-h)] / (2h), a second-order derivative approximation.',
    fields: [
      { name: 'expression', label: 'f(x)', defaultValue: 'sin(x)', wide: true },
      { name: 'x', label: 'Evaluation point x', defaultValue: '1' },
      { name: 'h', label: 'Step size h', defaultValue: '0.001' },
    ],
    run: (values) => {
      const result = centeredDividedDifference({
        expression: textOf(values, 'expression'),
        x: numberField(values, 'x', 'Evaluation point x'),
        h: numberField(values, 'h', 'Step size h'),
      });
      const notes: string[] = [];
      return {
        summary: [
          {
            label: "Approximation of f'(x)",
            value: formatNumber(result.approximation, 10),
          },
          { label: 'Step h', value: formatNumber(result.h, 10) },
        ],
        tables: [
          {
            title: 'Evaluation points',
            columns: pointColumns,
            rows: pointRows(
              result.evaluations.map((item) => ({ x: item.x, f: item.f })),
              notes,
            ),
          },
        ],
        notes,
      };
    },
  },
  {
    id: 'richardson',
    family: 'differentiation',
    label: "Richardson's Extrapolation",
    description:
      'Richardson extrapolation of centered difference quotients, combining rows with factors 4^j to eliminate higher-order error terms.',
    fields: [
      { name: 'expression', label: 'f(x)', defaultValue: 'sin(x)', wide: true },
      { name: 'x', label: 'Evaluation point x', defaultValue: '1' },
      { name: 'h', label: 'Initial step h', defaultValue: '0.2' },
      { name: 'levels', label: 'Maximum levels', defaultValue: '6' },
      { name: 'tolerance', label: 'Tolerance', defaultValue: '0.000000001' },
    ],
    run: (values) => {
      const h = numberField(values, 'h', 'Initial step h');
      const result = richardsonExtrapolation({
        expression: textOf(values, 'expression'),
        x: numberField(values, 'x', 'Evaluation point x'),
        h,
        levels: requireInteger(textOf(values, 'levels'), 'Levels', {
          min: 1,
          max: 16,
        }),
        tolerance: numberField(values, 'tolerance', 'Tolerance'),
      });
      const columnCount = result.table.length;
      return {
        summary: [
          {
            label: "Approximation of f'(x)",
            value: formatNumber(result.approximation, 12),
          },
          { label: 'Levels used', value: String(result.levelsUsed) },
          { label: 'Converged', value: result.converged ? 'Yes' : 'No' },
        ],
        tables: [
          {
            title: 'Extrapolation table',
            columns: [
              'k',
              'h_k',
              ...Array.from(
                { length: columnCount },
                (_, index) => `D(k,${index})`,
              ),
            ],
            rows: result.table.map((row, level) => [
              level,
              formatNumber(h / 2 ** level, 8),
              ...Array.from({ length: columnCount }, (_, column) =>
                column <= level ? formatNumber(row[column], 12) : '',
              ),
            ]),
          },
        ],
        notes: result.converged
          ? []
          : [
              'Richardson extrapolation reached the maximum number of levels without meeting the tolerance.',
            ],
      };
    },
  },

  // -------------------------------------------------- interpolation/regression
  {
    id: 'lagrange',
    family: 'interpolation',
    label: 'Lagrange Interpolating Polynomial',
    description:
      'Builds the unique interpolating polynomial through the supplied distinct data points in Lagrange form, expanded to power coefficients.',
    fields: [
      {
        name: 'points',
        label: 'Data points (x y per row)',
        defaultValue: '0 1\n1 3\n2 7',
        multiline: true,
        rows: 5,
        wide: true,
        helper:
          'One x y pair per line. Rows may also be separated with semicolons.',
      },
      {
        name: 'evaluateAt',
        label: 'Evaluate at x (optional)',
        defaultValue: '3',
        placeholder: 'Leave blank to skip',
      },
    ],
    run: (values) => {
      const result = lagrangeInterpolation({
        points: parsePoints(textOf(values, 'points')),
        evaluateAt: optionalNumberField(
          values,
          'evaluateAt',
          'Evaluation point',
        ),
      });
      const summary = [
        { label: 'Polynomial P(x)', value: result.polynomial },
        {
          label: 'Coefficients (ascending)',
          value: formatVector(result.coefficients, 10),
        },
      ];
      if (result.evaluatedValue !== undefined) {
        summary.push({
          label: 'P(evaluation point)',
          value: formatNumber(result.evaluatedValue, 10),
        });
      }
      return {
        summary,
        tables: [
          {
            title: 'Fitted values',
            columns: ['x', 'y', 'P(x)'],
            rows: result.fitted.map((point) => [
              formatNumber(point.x, 8),
              formatNumber(point.observed, 8),
              formatNumber(point.interpolated, 8),
            ]),
          },
        ],
      };
    },
  },
  {
    id: 'newton-divided-difference',
    family: 'interpolation',
    label: "Newton's Divided-Difference Interpolating Polynomial",
    description:
      'Computes the divided-difference table and Newton form coefficients, then expands the interpolating polynomial to power coefficients.',
    fields: [
      {
        name: 'points',
        label: 'Data points (x y per row)',
        defaultValue: '0 1\n1 3\n2 7',
        multiline: true,
        rows: 5,
        wide: true,
        helper:
          'One x y pair per line. Rows may also be separated with semicolons.',
      },
      {
        name: 'evaluateAt',
        label: 'Evaluate at x (optional)',
        defaultValue: '3',
        placeholder: 'Leave blank to skip',
      },
    ],
    run: (values) => {
      const result = newtonDividedDifference({
        points: parsePoints(textOf(values, 'points')),
        evaluateAt: optionalNumberField(
          values,
          'evaluateAt',
          'Evaluation point',
        ),
      });
      const summary = [
        { label: 'Polynomial P(x)', value: result.polynomial },
        {
          label: 'Coefficients (ascending)',
          value: formatVector(result.coefficients, 10),
        },
      ];
      if (result.evaluatedValue !== undefined) {
        summary.push({
          label: 'P(evaluation point)',
          value: formatNumber(result.evaluatedValue, 10),
        });
      }
      const width = result.dividedDifferences.length;
      return {
        summary,
        tables: [
          {
            title: 'Divided-difference table',
            columns: [
              'order',
              ...Array.from(
                { length: width },
                (_, index) => `entry ${index + 1}`,
              ),
            ],
            rows: result.dividedDifferences.map((row, order) => [
              order,
              ...Array.from({ length: width }, (_, column) =>
                column < row.length ? formatNumber(row[column], 10) : '',
              ),
            ]),
          },
          {
            title: 'Fitted values',
            columns: ['x', 'y', 'P(x)'],
            rows: result.fitted.map((point) => [
              formatNumber(point.x, 8),
              formatNumber(point.observed, 8),
              formatNumber(point.interpolated, 8),
            ]),
          },
        ],
      };
    },
  },
  {
    id: 'least-squares-linear',
    family: 'interpolation',
    label: 'Least-Squares Linear Regression',
    description:
      'Fits the least-squares straight line y = a + b*x and reports coefficients, r^2, predictions, and residuals.',
    fields: [
      {
        name: 'points',
        label: 'Data points (x y per row)',
        defaultValue: '0 1\n1 3\n2 5\n3 7',
        multiline: true,
        rows: 5,
        wide: true,
        helper: 'One x y pair per line.',
      },
    ],
    run: (values) => {
      const result = leastSquaresLinear({
        points: parsePoints(textOf(values, 'points')),
      });
      return {
        summary: [
          { label: 'Regression line', value: `y = ${result.polynomial}` },
          {
            label: 'Intercept a',
            value: formatNumber(result.coefficients[0], 10),
          },
          { label: 'Slope b', value: formatNumber(result.coefficients[1], 10) },
          { label: 'R-squared', value: formatNumber(result.rSquared, 10) },
        ],
        tables: [
          {
            title: 'Fitted values and residuals',
            columns: ['x', 'y', 'ŷ', 'y - ŷ'],
            rows: result.fitted.map((point) => [
              formatNumber(point.x, 8),
              formatNumber(point.observed, 8),
              formatNumber(point.predicted, 8),
              formatNumber(point.residual, 10),
            ]),
          },
        ],
      };
    },
  },
  {
    id: 'polynomial-regression',
    family: 'interpolation',
    label: 'Polynomial Regression (Linear/Polynomial)',
    description:
      'Fits a polynomial of the chosen degree by solving the normal equations with LU decomposition, reporting coefficients, r^2, predictions, and residuals.',
    fields: [
      {
        name: 'points',
        label: 'Data points (x y per row)',
        defaultValue: '-2 4\n-1 1\n0 0\n1 1\n2 4',
        multiline: true,
        rows: 6,
        wide: true,
        helper: 'One x y pair per line.',
      },
      { name: 'degree', label: 'Polynomial degree', defaultValue: '2' },
    ],
    run: (values) => {
      const result = polynomialRegression({
        points: parsePoints(textOf(values, 'points')),
        degree: requireInteger(textOf(values, 'degree'), 'Polynomial degree', {
          min: 0,
          max: 8,
        }),
      });
      return {
        summary: [
          { label: 'Fitted polynomial', value: result.polynomial },
          {
            label: 'Coefficients (ascending)',
            value: formatVector(result.coefficients, 10),
          },
          { label: 'R-squared', value: formatNumber(result.rSquared, 10) },
        ],
        tables: [
          {
            title: 'Fitted values and residuals',
            columns: ['x', 'y', 'ŷ', 'y - ŷ'],
            rows: result.fitted.map((point) => [
              formatNumber(point.x, 8),
              formatNumber(point.observed, 8),
              formatNumber(point.predicted, 8),
              formatNumber(point.residual, 10),
            ]),
          },
        ],
      };
    },
  },

  // -------------------------------------------------------------- linear systems
  {
    id: 'lu-decomposition',
    family: 'linearSystems',
    label: 'Matrix (LU) Decomposition',
    description:
      'Computes P*A = L*U using Doolittle elimination with partial pivoting and solves A*x = b by forward/backward substitution.',
    fields: [
      {
        name: 'matrixA',
        label: 'Matrix A (one row per line)',
        defaultValue: '2 1 -1\n-3 -1 2\n-2 1 2',
        multiline: true,
        rows: 4,
        wide: true,
        helper: 'Square matrix; entries separated by spaces or commas.',
      },
      {
        name: 'vectorB',
        label: 'Right-hand side b',
        defaultValue: '8 -11 -3',
        wide: true,
        helper: 'One number per unknown.',
      },
    ],
    run: (values) => {
      const matrix = parseMatrix(textOf(values, 'matrixA'), 'Matrix A');
      const b = parseNumberList(textOf(values, 'vectorB'), 'Right-hand side b');
      const { decomposition, solution } = luSolve(matrix, b);
      return {
        summary: [
          { label: 'Solution x', value: formatVector(solution, 10) },
          {
            label: 'Determinant',
            value: formatNumber(decomposition.determinant, 10),
          },
          {
            label: 'Row permutation',
            value: `[${decomposition.permutation.map((index) => index + 1).join(', ')}]`,
          },
        ],
        tables: [
          matrixTable('Lower triangular L', decomposition.L),
          matrixTable('Upper triangular U', decomposition.U),
        ],
      };
    },
  },
  {
    id: 'gauss-jacobi',
    family: 'linearSystems',
    label: 'Gauss-Jacobi Method',
    description:
      'Iteratively solves A*x = b using simultaneously updated Jacobi iterates. Works best for diagonally dominant systems with non-zero diagonal entries.',
    fields: [
      {
        name: 'matrixA',
        label: 'Matrix A (one row per line)',
        defaultValue: '4 1\n1 3',
        multiline: true,
        rows: 4,
        wide: true,
        helper: 'Square matrix with non-zero diagonal entries.',
      },
      {
        name: 'vectorB',
        label: 'Right-hand side b',
        defaultValue: '9 7',
        wide: true,
      },
      {
        name: 'initialGuess',
        label: 'Initial guess (optional)',
        defaultValue: '',
        placeholder: 'Leave blank for zeros',
      },
      { name: 'tolerance', label: 'Tolerance', defaultValue: '0.000000001' },
      {
        name: 'maxIterations',
        label: 'Maximum iterations',
        defaultValue: '100',
      },
    ],
    run: (values) => {
      const matrix = parseMatrix(textOf(values, 'matrixA'), 'Matrix A');
      const b = parseNumberList(textOf(values, 'vectorB'), 'Right-hand side b');
      const tolerance = numberField(values, 'tolerance', 'Tolerance');
      const maxIterations = requireInteger(
        textOf(values, 'maxIterations'),
        'Maximum iterations',
        { min: 1, max: 10000 },
      );
      const result = gaussJacobi(matrix, b, {
        initialGuess: parseOptionalVector(
          textOf(values, 'initialGuess'),
          'Initial guess',
        ),
        tolerance,
        maxIterations,
      });
      const notes: string[] = [];
      const rows = limitRows(
        result.history.map((record) => [
          record.iteration,
          ...record.x.map((value) => formatNumber(value, 10)),
          formatNumber(record.maxChange, 10),
          formatNumber(record.residual, 10),
        ]),
        notes,
      );
      return {
        summary: [
          { label: 'Solution x', value: formatVector(result.solution, 10) },
          { label: 'Converged', value: result.converged ? 'Yes' : 'No' },
          { label: 'Iterations', value: String(result.iterations) },
          {
            label: 'Final residual',
            value: formatNumber(residualNorm(matrix, result.solution, b), 10),
          },
        ],
        tables: [
          {
            title: 'Iteration history',
            columns: [
              'k',
              ...Array.from(
                { length: matrix.length },
                (_, index) => `x${index + 1}`,
              ),
              'max |Δx|',
              'residual',
            ],
            rows,
          },
        ],
        notes: result.converged
          ? notes
          : [
              'Gauss-Jacobi did not converge within the iteration limit.',
              ...notes,
            ],
      };
    },
  },
  {
    id: 'gauss-seidel',
    family: 'linearSystems',
    label: 'Gauss-Seidel Method',
    description:
      'Iteratively solves A*x = b using the newest available component values immediately within each sweep. Works best for diagonally dominant systems with non-zero diagonal entries.',
    fields: [
      {
        name: 'matrixA',
        label: 'Matrix A (one row per line)',
        defaultValue: '4 1\n1 3',
        multiline: true,
        rows: 4,
        wide: true,
        helper: 'Square matrix with non-zero diagonal entries.',
      },
      {
        name: 'vectorB',
        label: 'Right-hand side b',
        defaultValue: '9 7',
        wide: true,
      },
      {
        name: 'initialGuess',
        label: 'Initial guess (optional)',
        defaultValue: '',
        placeholder: 'Leave blank for zeros',
      },
      { name: 'tolerance', label: 'Tolerance', defaultValue: '0.000000001' },
      {
        name: 'maxIterations',
        label: 'Maximum iterations',
        defaultValue: '100',
      },
    ],
    run: (values) => {
      const matrix = parseMatrix(textOf(values, 'matrixA'), 'Matrix A');
      const b = parseNumberList(textOf(values, 'vectorB'), 'Right-hand side b');
      const tolerance = numberField(values, 'tolerance', 'Tolerance');
      const maxIterations = requireInteger(
        textOf(values, 'maxIterations'),
        'Maximum iterations',
        { min: 1, max: 10000 },
      );
      const result = gaussSeidel(matrix, b, {
        initialGuess: parseOptionalVector(
          textOf(values, 'initialGuess'),
          'Initial guess',
        ),
        tolerance,
        maxIterations,
      });
      const notes: string[] = [];
      const rows = limitRows(
        result.history.map((record) => [
          record.iteration,
          ...record.x.map((value) => formatNumber(value, 10)),
          formatNumber(record.maxChange, 10),
          formatNumber(record.residual, 10),
        ]),
        notes,
      );
      return {
        summary: [
          { label: 'Solution x', value: formatVector(result.solution, 10) },
          { label: 'Converged', value: result.converged ? 'Yes' : 'No' },
          { label: 'Iterations', value: String(result.iterations) },
          {
            label: 'Final residual',
            value: formatNumber(residualNorm(matrix, result.solution, b), 10),
          },
        ],
        tables: [
          {
            title: 'Iteration history',
            columns: [
              'k',
              ...Array.from(
                { length: matrix.length },
                (_, index) => `x${index + 1}`,
              ),
              'max |Δx|',
              'residual',
            ],
            rows,
          },
        ],
        notes: result.converged
          ? notes
          : [
              'Gauss-Seidel did not converge within the iteration limit.',
              ...notes,
            ],
      };
    },
  },

  // ---------------------------------------------------------------------- ODEs
  {
    id: 'euler',
    family: 'ode',
    label: "Euler's Method",
    description:
      "Explicit Euler integration of y' = f(x, y) using y_(k+1) = y_k + h*f(x_k, y_k).",
    fields: [
      {
        name: 'expression',
        label: "f(x, y) for y' = f(x, y)",
        defaultValue: 'y',
        wide: true,
        helper: 'Use x and y as variables, e.g. x + sin(y).',
      },
      { name: 'x0', label: 'Initial x0', defaultValue: '0' },
      { name: 'y0', label: 'Initial y0', defaultValue: '1' },
      { name: 'h', label: 'Step size h', defaultValue: '0.1' },
      { name: 'steps', label: 'Number of steps', defaultValue: '10' },
    ],
    run: (values) => {
      const result = eulerMethod({
        expression: textOf(values, 'expression'),
        x0: numberField(values, 'x0', 'Initial x0'),
        y0: numberField(values, 'y0', 'Initial y0'),
        h: numberField(values, 'h', 'Step size h'),
        steps: requireInteger(textOf(values, 'steps'), 'Number of steps', {
          min: 1,
          max: 10000,
        }),
      });
      const notes: string[] = [];
      return {
        summary: [
          { label: 'Final x', value: formatNumber(result.finalX, 10) },
          { label: 'Final y', value: formatNumber(result.finalY, 10) },
          { label: 'Steps', value: String(result.points.length - 1) },
        ],
        tables: [
          {
            title: 'Solution path',
            columns: ['step', 'x', 'y'],
            rows: limitRows(
              result.points.map((point) => [
                point.step,
                formatNumber(point.x, 10),
                formatNumber(point.y, 10),
              ]),
              notes,
            ),
          },
        ],
        notes,
      };
    },
  },
  {
    id: 'runge-kutta',
    family: 'ode',
    label: 'Runge-Kutta Method (RK4)',
    description:
      "Classical fourth-order Runge-Kutta integration of y' = f(x, y).",
    fields: [
      {
        name: 'expression',
        label: "f(x, y) for y' = f(x, y)",
        defaultValue: 'y',
        wide: true,
        helper: 'Use x and y as variables, e.g. x + sin(y).',
      },
      { name: 'x0', label: 'Initial x0', defaultValue: '0' },
      { name: 'y0', label: 'Initial y0', defaultValue: '1' },
      { name: 'h', label: 'Step size h', defaultValue: '0.1' },
      { name: 'steps', label: 'Number of steps', defaultValue: '10' },
    ],
    run: (values) => {
      const result = rungeKutta4({
        expression: textOf(values, 'expression'),
        x0: numberField(values, 'x0', 'Initial x0'),
        y0: numberField(values, 'y0', 'Initial y0'),
        h: numberField(values, 'h', 'Step size h'),
        steps: requireInteger(textOf(values, 'steps'), 'Number of steps', {
          min: 1,
          max: 10000,
        }),
      });
      const notes: string[] = [];
      return {
        summary: [
          { label: 'Final x', value: formatNumber(result.finalX, 10) },
          { label: 'Final y', value: formatNumber(result.finalY, 10) },
          { label: 'Steps', value: String(result.points.length - 1) },
        ],
        tables: [
          {
            title: 'Solution path',
            columns: ['step', 'x', 'y'],
            rows: limitRows(
              result.points.map((point) => [
                point.step,
                formatNumber(point.x, 10),
                formatNumber(point.y, 10),
              ]),
              notes,
            ),
          },
        ],
        notes,
      };
    },
  },
  {
    id: 'shooting-bvp',
    family: 'ode',
    label: 'Boundary Value Problem (Shooting Method)',
    description:
      "Solves y'' = f(x, y, y') on [a, b] with y(a) = alpha and y(b) = beta. RK4 integrates each shot and the secant method adjusts the unknown initial slope y'(a).",
    fields: [
      {
        name: 'expression',
        label: "f(x, y, yp) for y'' = f(x, y, yp)",
        defaultValue: '-y',
        wide: true,
        helper: "yp denotes y'(x). Default solves y'' = -y.",
      },
      { name: 'a', label: 'Left endpoint a', defaultValue: '0' },
      {
        name: 'b',
        label: 'Right endpoint b',
        defaultValue: '1.5707963267948966',
      },
      { name: 'alpha', label: 'y(a) = alpha', defaultValue: '0' },
      { name: 'beta', label: 'y(b) = beta', defaultValue: '1' },
      { name: 'steps', label: 'RK4 steps per shot', defaultValue: '100' },
      { name: 'tolerance', label: 'Tolerance', defaultValue: '0.00000001' },
      {
        name: 'maxIterations',
        label: 'Maximum iterations',
        defaultValue: '50',
      },
      {
        name: 'initialSlope1',
        label: 'Initial slope guess 1 (optional)',
        defaultValue: '',
        placeholder: 'Leave blank for chord slope',
      },
      {
        name: 'initialSlope2',
        label: 'Initial slope guess 2 (optional)',
        defaultValue: '',
        placeholder: 'Leave blank for chord slope + 1',
      },
    ],
    run: (values) => {
      const result = shootingMethod({
        expression: textOf(values, 'expression'),
        a: numberField(values, 'a', 'Left endpoint a'),
        b: numberField(values, 'b', 'Right endpoint b'),
        alpha: numberField(values, 'alpha', 'alpha'),
        beta: numberField(values, 'beta', 'beta'),
        steps: requireInteger(textOf(values, 'steps'), 'Steps per shot', {
          min: 2,
          max: 10000,
        }),
        tolerance: numberField(values, 'tolerance', 'Tolerance'),
        maxIterations: requireInteger(
          textOf(values, 'maxIterations'),
          'Maximum iterations',
          { min: 1, max: 500 },
        ),
        initialSlope1: optionalNumberField(
          values,
          'initialSlope1',
          'Initial slope 1',
        ),
        initialSlope2: optionalNumberField(
          values,
          'initialSlope2',
          'Initial slope 2',
        ),
      });
      const notes: string[] = [];
      const solutionRows = limitRows(
        result.solution.map((point) => [
          point.step,
          formatNumber(point.x, 10),
          formatNumber(point.y, 10),
        ]),
        notes,
      );
      return {
        summary: [
          {
            label: "Initial slope y'(a)",
            value: formatNumber(result.initialSlope, 10),
          },
          { label: 'y(b)', value: formatNumber(result.yAtB, 10) },
          { label: 'Iterations', value: String(result.iterations) },
          { label: 'Converged', value: result.converged ? 'Yes' : 'No' },
        ],
        tables: [
          {
            title: 'Shooting iterations',
            columns: ['k', 'slope guess', 'y(b)', 'y(b) - beta'],
            rows: result.history.map((item) => [
              item.iteration,
              formatNumber(item.slope, 10),
              formatNumber(item.yAtB, 10),
              formatNumber(item.error, 10),
            ]),
          },
          {
            title: 'Final solution path',
            columns: ['step', 'x', 'y'],
            rows: solutionRows,
          },
        ],
        notes: result.converged
          ? notes
          : [
              'Shooting method did not converge within the iteration limit.',
              ...notes,
            ],
      };
    },
  },
  {
    id: 'power-iteration',
    family: 'ode',
    label: 'Eigenvalue Problem (Power Iteration)',
    description:
      'Finds the dominant eigenvalue and corresponding eigenvector of a square matrix by repeated matrix-vector multiplication with Rayleigh quotient estimation.',
    fields: [
      {
        name: 'matrixA',
        label: 'Matrix A (one row per line)',
        defaultValue: '4 1\n2 3',
        multiline: true,
        rows: 4,
        wide: true,
        helper: 'Square matrix. Default eigenvalues are 5 and 2.',
      },
      {
        name: 'initialVector',
        label: 'Initial vector (optional)',
        defaultValue: '1 0',
        wide: true,
        placeholder: 'Leave blank for all ones',
      },
      { name: 'tolerance', label: 'Tolerance', defaultValue: '0.000000001' },
      {
        name: 'maxIterations',
        label: 'Maximum iterations',
        defaultValue: '1000',
      },
    ],
    run: (values) => {
      const result = powerIteration(
        parseMatrix(textOf(values, 'matrixA'), 'Matrix A'),
        {
          initialVector: parseOptionalVector(
            textOf(values, 'initialVector'),
            'Initial vector',
          ),
          tolerance: numberField(values, 'tolerance', 'Tolerance'),
          maxIterations: requireInteger(
            textOf(values, 'maxIterations'),
            'Maximum iterations',
            { min: 1, max: 10000 },
          ),
        },
      );
      const notes: string[] = [];
      const lastRecord = result.history[result.history.length - 1];
      return {
        summary: [
          {
            label: 'Dominant eigenvalue',
            value: formatNumber(result.eigenvalue, 10),
          },
          { label: 'Eigenvector', value: formatVector(result.eigenvector, 10) },
          { label: 'Iterations', value: String(result.iterations) },
          { label: 'Converged', value: result.converged ? 'Yes' : 'No' },
          {
            label: 'Final residual',
            value: formatNumber(lastRecord ? lastRecord.residual : 0, 10),
          },
        ],
        tables: [
          {
            title: 'Power iteration history',
            columns: ['k', 'Rayleigh quotient', 'residual', 'vector'],
            rows: limitRows(
              result.history.map((record) => [
                record.iteration,
                formatNumber(record.eigenvalue, 10),
                formatNumber(record.residual, 10),
                formatVector(record.vector, 8),
              ]),
              notes,
            ),
          },
        ],
        notes: result.converged
          ? notes
          : [
              'Power iteration did not converge within the iteration limit.',
              ...notes,
            ],
      };
    },
  },
];

export const getMethodsForFamily = (familyId: string): MethodDefinition[] =>
  METHODS.filter((method) => method.family === familyId);

export const getFamily = (familyId: string): FamilyDefinition =>
  FAMILIES.find((family) => family.id === familyId) ?? FAMILIES[0];

export const getInitialValues = (
  method: MethodDefinition,
): Record<string, string> =>
  Object.fromEntries(
    method.fields.map((field) => [field.name, field.defaultValue]),
  );
