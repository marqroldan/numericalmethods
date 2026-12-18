import katex from 'katex';
import { describe, expect, it } from 'vitest';

import { getInitialValues } from './catalog';
import { buildFormulaPreview } from './formulaBuilders';
import { NAVIGATION_METHODS } from './navigation';
import { createPolynomialFormValues } from './polynomialRoot';

const defaultsFor = (method: (typeof NAVIGATION_METHODS)[number]) =>
  method.source === 'polynomial'
    ? createPolynomialFormValues()
    : getInitialValues(method);

describe('equation previews', () => {
  it.each(NAVIGATION_METHODS.map((method) => [method.label, method] as const))(
    '%s renders a valid LaTeX preview with its default inputs',
    (_label, method) => {
      const preview = buildFormulaPreview(method.id, defaultsFor(method));

      expect(preview.lines.length).toBeGreaterThan(0);
      for (const line of preview.lines) {
        expect(line.text.trim().length).toBeGreaterThan(0);
        expect(line.latex).not.toBeNull();
        expect(() =>
          katex.renderToString(line.latex ?? '', {
            displayMode: true,
            throwOnError: true,
            strict: 'ignore',
          }),
        ).not.toThrow();
      }
    },
  );

  it('shows the polynomial for polynomial root methods', () => {
    const preview = buildFormulaPreview(
      'bisection',
      createPolynomialFormValues(),
    );

    expect(preview.lines[0].text).toBe('f(x) = x^3 - 4x^2 + x - 10');
    expect(preview.lines[0].latex).toBe('f(x) = x^{3} - 4x^{2} + x - 10');
    expect(
      buildFormulaPreview('bairstow', createPolynomialFormValues()).lines[0]
        .text,
    ).toContain('p(x) =');
  });

  it('renders Newton-Raphson expressions and explicit derivatives', () => {
    const defaults = defaultsFor(
      NAVIGATION_METHODS.find((method) => method.id === 'newton-raphson')!,
    );
    const plain = buildFormulaPreview('newton-raphson', defaults);
    expect(plain.lines).toHaveLength(1);
    expect(plain.lines[0].text).toBe('f(x) = x^2 - 2');
    expect(plain.lines[0].latex).toBe('f(x) = x^{2} - 2');

    const withDerivative = buildFormulaPreview('newton-raphson', {
      ...defaults,
      expression: '\\frac{x}{2}',
      derivative: '\\frac{1}{2}',
    });
    expect(withDerivative.lines).toHaveLength(2);
    expect(withDerivative.lines[0].latex).toBe('f(x) = \\frac{x}{2}');
    expect(withDerivative.lines[1].latex).toBe("f'(x) = \\frac{1}{2}");
  });

  it('falls back to plain text for incomplete or invalid expressions', () => {
    const preview = buildFormulaPreview('newton-raphson', {
      expression: 'sin(',
      derivative: '',
    });

    expect(preview.lines[0].text).toBe('f(x) = sin(');
    expect(preview.lines[0].latex).toBeNull();
  });

  it('renders integrals with the current expression and bounds', () => {
    const preview = buildFormulaPreview('simpson13-multiple', {
      expression: 'sin(x)',
      a: '0',
      b: '3.141592653589793',
      n: '10',
    });

    expect(preview.lines[0].latex).toBe('f(x) = \\sin\\left(x\\right)');
    expect(preview.lines[1].latex).toBe(
      '\\int_{0}^{3.141592653589793} f(x)\\,dx',
    );
    expect(preview.lines[1].text).toContain(
      'from x = 0 to x = 3.141592653589793',
    );
  });

  it('omits an invalid integral bound from LaTeX and keeps the plain hint', () => {
    const preview = buildFormulaPreview('trapezoidal', {
      expression: 'x^2',
      a: 'zero',
      b: '1',
    });

    expect(preview.lines[0].latex).toBe('f(x) = x^{2}');
    expect(preview.lines[1].latex).toBeNull();
    expect(preview.lines[1].text).toContain('x = a');
  });

  it('shows actual finite-difference formulas with current x and h', () => {
    const forward = buildFormulaPreview('forward-difference', {
      expression: 'sin(x)',
      x: '1',
      h: '0.001',
    });
    expect(forward.lines[0].latex).toBe('f(x) = \\sin\\left(x\\right)');
    expect(forward.lines[1].text).toBe("f'(1) ≈ [f(1 + 0.001) - f(1)] / 0.001");
    expect(forward.lines[1].latex).toContain("f'\\left(1\\right)");
    expect(forward.lines[1].latex).toContain('\\frac');

    const centered = buildFormulaPreview('centered-difference', {
      expression: 'x^2',
      x: '2',
      h: '0.1',
    });
    expect(centered.lines[1].text).toContain('(2 * 0.1)');
    expect(centered.lines[1].latex).toContain('2\\left(0.1\\right)');
  });

  it('renders current matrix systems and eigenvalue equations', () => {
    const system = buildFormulaPreview('gauss-seidel', {
      matrixA: '4 1\n1 3',
      vectorB: '9 7',
    });
    expect(system.lines[0].text).toBe(
      'A x = b,  A = [[4, 1], [1, 3]],  b = [9, 7]',
    );
    expect(system.lines[0].latex).toContain(
      '\\begin{bmatrix} 4 & 1 \\\\ 1 & 3 \\end{bmatrix}',
    );
    expect(system.lines[0].latex).toContain(
      '\\begin{bmatrix} 9 \\\\ 7 \\end{bmatrix}',
    );

    const eigen = buildFormulaPreview('power-iteration', {
      matrixA: '4 1\n2 3',
      initialVector: '1 0',
    });
    expect(eigen.lines[0].latex).toContain('A v = \\lambda v');
    expect(eigen.lines[0].latex).toContain(
      '\\begin{bmatrix} 4 & 1 \\\\ 2 & 3 \\end{bmatrix}',
    );

    expect(
      buildFormulaPreview('lu-decomposition', {
        matrixA: 'not a matrix',
        vectorB: '1',
      }).lines[0].text,
    ).toBe('A x = b');
  });

  it('renders ODEs and boundary conditions with current values', () => {
    const euler = buildFormulaPreview('euler', {
      expression: 'x + y',
      x0: '0',
      y0: '1',
      h: '0.1',
      steps: '10',
    });
    expect(euler.lines[0].text).toBe("y' = x + y,  y(0) = 1");
    expect(euler.lines[0].latex).toBe(
      "y' = x + y, \\quad y\\left(0\\right) = 1",
    );

    const shooting = buildFormulaPreview('shooting-bvp', {
      expression: '-y',
      a: '0',
      b: '1.5707963267948966',
      alpha: '0',
      beta: '1',
    });
    expect(shooting.lines[0].latex).toContain("y'' = -y");
    expect(shooting.lines[0].latex).toContain('y(0) = 0');
    expect(shooting.lines[0].latex).toContain('y(1.5707963267948966) = 1');
    expect(shooting.lines[0].text).toContain('y(1.5707963267948966) = 1');
  });

  it('builds regression and interpolation equations', () => {
    expect(
      buildFormulaPreview('polynomial-regression', { degree: '2' }).lines[0],
    ).toEqual({
      text: 'ŷ = a_0 + a_1 x + a_2 x^2',
      latex: '\\hat{y} = a_{0} + a_{1}x + a_{2}x^{2}',
    });
    expect(buildFormulaPreview('least-squares-linear', {}).lines[0].latex).toBe(
      '\\hat{y} = a + b x',
    );
    expect(buildFormulaPreview('lagrange', {}).lines[0].latex).toContain(
      '\\sum_{i=0}^{n}',
    );
    expect(
      buildFormulaPreview('newton-divided-difference', {}).lines[0].latex,
    ).toContain('\\prod_{j=0}^{k-1}');
  });

  it('preserves full JavaScript number values in previews instead of silently rounding them', () => {
    const polynomial = buildFormulaPreview('bisection', {
      ...createPolynomialFormValues(),
      coefficients: '0.1 0.30000000000000004 1',
    });
    expect(polynomial.lines[0].text).toBe(
      'f(x) = 0.1x^2 + 0.30000000000000004x + 1',
    );
    expect(polynomial.lines[0].latex).toBe(
      'f(x) = 0.1x^{2} + 0.30000000000000004x + 1',
    );

    const system = buildFormulaPreview('gauss-jacobi', {
      matrixA: '0.1 0.2\n0.30000000000000004 1',
      vectorB: '0.30000000000000004 1',
    });
    expect(system.lines[0].text).toContain('0.30000000000000004');
    expect(system.lines[0].latex).toContain('0.30000000000000004');
  });
});
