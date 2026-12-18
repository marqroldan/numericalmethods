import {
  expressionToLatex,
  formatLatexNumber,
  parseMatrix,
  parseNumberList,
  polynomialToLatex,
} from '@Numerical';

export type FormulaViewMode = 'text' | 'latex';

export interface FormulaLine {
  text: string;
  latex: string | null;
}

export interface FormulaPreview {
  lines: FormulaLine[];
}

const textOf = (values: Record<string, string>, name: string): string =>
  (values[name] ?? '').trim();

const numberOf = (raw: string): number | null => {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const value = Number(trimmed.replace(/,/g, ''));
  return Number.isFinite(value) ? value : null;
};

const expressionLatex = (
  raw: string,
  variables: string[] = ['x'],
): string | null => {
  if (!raw.trim()) return null;
  try {
    return expressionToLatex(raw, variables);
  } catch {
    return null;
  }
};

const polynomialText = (
  coefficientsAscending: number[],
  variable = 'x',
): string => {
  const terms: string[] = [];

  for (let index = coefficientsAscending.length - 1; index >= 0; index -= 1) {
    const coefficient = coefficientsAscending[index];
    if (!Number.isFinite(coefficient) || coefficient === 0) continue;

    const absoluteValue = Math.abs(coefficient);
    const magnitude =
      absoluteValue === 1 && index > 0 ? '' : String(absoluteValue);
    const variableText =
      index === 0 ? '' : index === 1 ? variable : `${variable}^${index}`;
    const body = `${magnitude}${variableText}`;
    const negative = coefficient < 0;

    terms.push(
      terms.length === 0
        ? `${negative ? '-' : ''}${body}`
        : ` ${negative ? '-' : '+'} ${body}`,
    );
  }

  return terms.length ? terms.join('') : '0';
};

const polynomialLine = (
  values: Record<string, string>,
  name: string,
): FormulaLine => {
  const raw = textOf(values, 'coefficients');

  try {
    const coefficients = parseNumberList(raw, 'Coefficients');
    const ascending = [...coefficients].reverse();
    return {
      text: `${name}(x) = ${polynomialText(ascending)}`,
      latex: `${name}(x) = ${polynomialToLatex(ascending)}`,
    };
  } catch {
    return {
      text: `${name}(x) = ${raw || '…'}`,
      latex: null,
    };
  }
};

const symbol = (raw: string, fallback: string): string => {
  const value = numberOf(raw);
  return value === null ? fallback : raw.trim();
};

const latexSymbol = (raw: string, fallback: string): string => {
  const value = numberOf(raw);
  return value === null ? fallback : formatLatexNumber(value);
};

const matrixText = (matrix: number[][]): string =>
  `[${matrix.map((row) => `[${row.map((value) => String(value)).join(', ')}]`).join(', ')}]`;

const matrixLatex = (matrix: number[][]): string =>
  `\\begin{bmatrix} ${matrix
    .map((row) => row.map((value) => formatLatexNumber(value)).join(' & '))
    .join(' \\\\ ')} \\end{bmatrix}`;

const vectorText = (vector: number[]): string =>
  `[${vector.map((value) => String(value)).join(', ')}]`;

const vectorLatex = (vector: number[]): string =>
  `\\begin{bmatrix} ${vector
    .map((value) => formatLatexNumber(value))
    .join(' \\\\ ')} \\end{bmatrix}`;

const tryMatrix = (raw: string): number[][] | null => {
  try {
    const matrix = parseMatrix(raw, 'Matrix A');
    return matrix.length ? matrix : null;
  } catch {
    return null;
  }
};

const tryVector = (raw: string): number[] | null => {
  try {
    return parseNumberList(raw, 'Right-hand side b');
  } catch {
    return null;
  }
};

const buildIntegrationPreview = (
  values: Record<string, string>,
): FormulaPreview => {
  const expression = textOf(values, 'expression');
  const aRaw = textOf(values, 'a');
  const bRaw = textOf(values, 'b');
  const a = numberOf(aRaw);
  const b = numberOf(bRaw);
  const aText = symbol(aRaw, 'a');
  const bText = symbol(bRaw, 'b');
  const aLatex = latexSymbol(aRaw, 'a');
  const bLatex = latexSymbol(bRaw, 'b');
  const integrand = expressionLatex(expression);

  return {
    lines: [
      {
        text: `f(x) = ${expression || '…'}`,
        latex: integrand ? `f(x) = ${integrand}` : null,
      },
      {
        text: `∫ f(x) dx from x = ${aText} to x = ${bText}`,
        latex:
          a !== null && b !== null
            ? `\\int_{${aLatex}}^{${bLatex}} f(x)\\,dx`
            : null,
      },
    ],
  };
};

const buildDifferencePreview = (
  kind: 'forward' | 'backward' | 'centered',
  values: Record<string, string>,
): FormulaPreview => {
  const expression = textOf(values, 'expression');
  const xRaw = textOf(values, 'x');
  const hRaw = textOf(values, 'h');
  const xText = symbol(xRaw, 'x');
  const hText = symbol(hRaw, 'h');
  const xLatex = latexSymbol(xRaw, 'x');
  const hLatex = latexSymbol(hRaw, 'h');
  const integrand = expressionLatex(expression);

  let text: string;
  let latex: string;

  if (kind === 'forward') {
    text = `f'(${xText}) ≈ [f(${xText} + ${hText}) - f(${xText})] / ${hText}`;
    latex = `f'\\left(${xLatex}\\right) \\approx \\frac{f\\left(${xLatex} + ${hLatex}\\right) - f\\left(${xLatex}\\right)}{${hLatex}}`;
  } else if (kind === 'backward') {
    text = `f'(${xText}) ≈ [f(${xText}) - f(${xText} - ${hText})] / ${hText}`;
    latex = `f'\\left(${xLatex}\\right) \\approx \\frac{f\\left(${xLatex}\\right) - f\\left(${xLatex} - ${hLatex}\\right)}{${hLatex}}`;
  } else {
    text = `f'(${xText}) ≈ [f(${xText} + ${hText}) - f(${xText} - ${hText})] / (2 * ${hText})`;
    latex = `f'\\left(${xLatex}\\right) \\approx \\frac{f\\left(${xLatex} + ${hLatex}\\right) - f\\left(${xLatex} - ${hLatex}\\right)}{2\\left(${hLatex}\\right)}`;
  }

  return {
    lines: [
      {
        text: `f(x) = ${expression || '…'}`,
        latex: integrand ? `f(x) = ${integrand}` : null,
      },
      { text, latex },
    ],
  };
};

const polynomialRegressionLine = (
  values: Record<string, string>,
): FormulaLine => {
  const rawDegree = textOf(values, 'degree');
  const degree = numberOf(rawDegree);

  if (
    degree === null ||
    !Number.isInteger(degree) ||
    degree < 0 ||
    degree > 8
  ) {
    return {
      text: 'ŷ = a_0 + a_1 x + ... + a_d x^d',
      latex: '\\hat{y} = a_{0} + a_{1}x + \\cdots + a_{d}x^{d}',
    };
  }

  const textTerms: string[] = [];
  const latexTerms: string[] = [];

  for (let index = 0; index <= degree; index += 1) {
    if (index === 0) {
      textTerms.push('a_0');
      latexTerms.push('a_{0}');
    } else if (index === 1) {
      textTerms.push('a_1 x');
      latexTerms.push('a_{1}x');
    } else {
      textTerms.push(`a_${index} x^${index}`);
      latexTerms.push(`a_{${index}}x^{${index}}`);
    }
  }

  return {
    text: `ŷ = ${textTerms.join(' + ')}`,
    latex: `\\hat{y} = ${latexTerms.join(' + ')}`,
  };
};

const buildLinearSystemPreview = (
  methodId: string,
  values: Record<string, string>,
): FormulaPreview => {
  const matrix = tryMatrix(textOf(values, 'matrixA'));

  if (methodId === 'power-iteration') {
    if (!matrix) {
      return {
        lines: [{ text: 'A v = λ v', latex: 'A v = \\lambda v' }],
      };
    }

    return {
      lines: [
        {
          text: `A v = λ v,  A = ${matrixText(matrix)}`,
          latex: `A v = \\lambda v, \\quad A = ${matrixLatex(matrix)}`,
        },
      ],
    };
  }

  const vector = tryVector(textOf(values, 'vectorB'));

  if (matrix && vector) {
    return {
      lines: [
        {
          text: `A x = b,  A = ${matrixText(matrix)},  b = ${vectorText(vector)}`,
          latex: `A x = b, \\quad A = ${matrixLatex(matrix)}, \\quad b = ${vectorLatex(vector)}`,
        },
      ],
    };
  }

  if (matrix) {
    return {
      lines: [
        {
          text: `A = ${matrixText(matrix)}`,
          latex: `A = ${matrixLatex(matrix)}`,
        },
      ],
    };
  }

  return { lines: [{ text: 'A x = b', latex: 'A x = b' }] };
};

const buildODEPreview = (
  methodId: string,
  values: Record<string, string>,
): FormulaPreview => {
  const expression = textOf(values, 'expression');
  const odeExpression = expressionLatex(expression, ['x', 'y']);
  const x0Raw = textOf(values, 'x0');
  const y0Raw = textOf(values, 'y0');
  const x0 = symbol(x0Raw, 'x_0');
  const y0 = symbol(y0Raw, 'y_0');
  const x0Latex = latexSymbol(x0Raw, 'x_{0}');
  const y0Latex = latexSymbol(y0Raw, 'y_{0}');

  if (methodId === 'euler' || methodId === 'runge-kutta') {
    return {
      lines: [
        {
          text: `y' = ${expression || '…'},  y(${x0}) = ${y0}`,
          latex: odeExpression
            ? `y' = ${odeExpression}, \\quad y\\left(${x0Latex}\\right) = ${y0Latex}`
            : null,
        },
      ],
    };
  }

  if (methodId === 'shooting-bvp') {
    const bvpExpression = expressionLatex(expression, ['x', 'y', 'yp']);
    const aText = symbol(textOf(values, 'a'), 'a');
    const bText = symbol(textOf(values, 'b'), 'b');
    const alphaText = symbol(textOf(values, 'alpha'), 'α');
    const betaText = symbol(textOf(values, 'beta'), 'β');
    const aLatex = latexSymbol(textOf(values, 'a'), 'a');
    const bLatex = latexSymbol(textOf(values, 'b'), 'b');
    const alphaLatex = latexSymbol(textOf(values, 'alpha'), '\\alpha');
    const betaLatex = latexSymbol(textOf(values, 'beta'), '\\beta');

    return {
      lines: [
        {
          text: `y'' = ${expression || '…'},  y(${aText}) = ${alphaText},  y(${bText}) = ${betaText}`,
          latex: bvpExpression
            ? `y'' = ${bvpExpression}, \\quad y(${aLatex}) = ${alphaLatex}, \\quad y(${bLatex}) = ${betaLatex}`
            : null,
        },
      ],
    };
  }

  return buildLinearSystemPreview(methodId, values);
};

export const buildFormulaPreview = (
  methodId: string,
  values: Record<string, string>,
): FormulaPreview => {
  switch (methodId) {
    case 'bisection':
    case 'regulafalsi':
    case 'secant':
      return { lines: [polynomialLine(values, 'f')] };
    case 'muller':
    case 'bairstow':
      return { lines: [polynomialLine(values, 'p')] };
    case 'newton-raphson': {
      const expression = textOf(values, 'expression');
      const derivative = textOf(values, 'derivative');
      const latexExpression = expressionLatex(expression);
      const latexDerivative = derivative ? expressionLatex(derivative) : null;
      const lines: FormulaLine[] = [
        {
          text: `f(x) = ${expression || '…'}`,
          latex: latexExpression ? `f(x) = ${latexExpression}` : null,
        },
      ];

      if (derivative) {
        lines.push({
          text: `f'(x) = ${derivative}`,
          latex: latexDerivative ? `f'(x) = ${latexDerivative}` : null,
        });
      }

      return { lines };
    }
    case 'fixed-point': {
      const expression = textOf(values, 'expression');
      const latexExpression = expressionLatex(expression);
      return {
        lines: [
          {
            text: `g(x) = ${expression || '…'}`,
            latex: latexExpression ? `g(x) = ${latexExpression}` : null,
          },
        ],
      };
    }
    case 'trapezoidal':
    case 'trapezoidal-multiple':
    case 'simpson13':
    case 'simpson13-multiple':
    case 'simpson38':
    case 'simpson38-multiple':
    case 'romberg':
    case 'monte-carlo':
      return buildIntegrationPreview(values);
    case 'forward-difference':
      return buildDifferencePreview('forward', values);
    case 'backward-difference':
      return buildDifferencePreview('backward', values);
    case 'centered-difference':
      return buildDifferencePreview('centered', values);
    case 'richardson': {
      const expression = textOf(values, 'expression');
      const integrand = expressionLatex(expression);
      return {
        lines: [
          {
            text: `f(x) = ${expression || '…'}`,
            latex: integrand ? `f(x) = ${integrand}` : null,
          },
          {
            text: 'D(k, j) = [4^j D(k, j-1) - D(k-1, j-1)] / (4^j - 1)',
            latex: 'D_{k,j} = \\frac{4^{j}D_{k,j-1} - D_{k-1,j-1}}{4^{j} - 1}',
          },
        ],
      };
    }
    case 'lagrange':
      return {
        lines: [
          {
            text: 'P(x) = Σ_{i=0}^{n} y_i ∏_{j≠i} (x - x_j) / (x_i - x_j)',
            latex:
              'P(x) = \\sum_{i=0}^{n} y_i \\prod_{j \\ne i} \\frac{x - x_j}{x_i - x_j}',
          },
        ],
      };
    case 'newton-divided-difference':
      return {
        lines: [
          {
            text: 'P(x) = f[x_0] + Σ_{k=1}^{n} f[x_0, ..., x_k] ∏_{j=0}^{k-1} (x - x_j)',
            latex:
              'P(x) = f[x_0] + \\sum_{k=1}^{n} f[x_0, \\ldots, x_k] \\prod_{j=0}^{k-1} \\left(x - x_j\\right)',
          },
        ],
      };
    case 'least-squares-linear':
      return {
        lines: [{ text: 'ŷ = a + b x', latex: '\\hat{y} = a + b x' }],
      };
    case 'polynomial-regression':
      return { lines: [polynomialRegressionLine(values)] };
    case 'lu-decomposition':
    case 'gauss-jacobi':
    case 'gauss-seidel':
      return buildLinearSystemPreview(methodId, values);
    case 'euler':
    case 'runge-kutta':
    case 'shooting-bvp':
    case 'power-iteration':
      return buildODEPreview(methodId, values);
    default:
      return {
        lines: [{ text: 'Equation preview unavailable.', latex: null }],
      };
  }
};
