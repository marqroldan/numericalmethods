# Numerical Methods

Numerical methods workbench built with React, TypeScript, and SCSS. One
searchable method library covers root finding, integration, differentiation,
interpolation/regression, linear systems, and ODEs/eigenvalues.

https://marqroldan.github.io/numericalmethods/

### Implemented methods

All methods live in one workspace, grouped by task. Root-finders share one
group, so there is no separate polynomial-root-finder app to switch to.

**Root Finding**

- Bisection, with rounding rules, possible-root combinations, and a values locator
- Regula Falsi, with the same polynomial tools
- Secant, with the same polynomial tools
- Newton-Raphson, with automatic or explicit derivatives
- Fixed-Point Iteration (method of successive substitution, MOSS)
- Muller's Method (real and complex roots)
- Bairstow's Method (quadratic factors, deflation, real/complex roots)

**Integration**

- Trapezoidal Rule (single and multiple application)
- Simpson's 1/3 Rule (single and multiple application)
- Simpson's 3/8 Rule (single and multiple application)
- Romberg Integration
- Monte Carlo Integration (seeded)

**Differentiation**

- Forward, Backward, and Centered Divided Differences
- Richardson's Extrapolation

**Interpolation & Regression**

- Lagrange Interpolating Polynomial
- Newton's Divided-Difference Interpolating Polynomial
- Least-Squares Linear Regression
- Polynomial Regression (normal equations via LU)

**Linear Systems**

- LU Decomposition (partial pivoting)
- Gauss-Jacobi Method
- Gauss-Seidel Method

**ODEs & Eigenvalues**

- Euler's Method
- Runge-Kutta Method (RK4)
- Boundary Value Problem (Shooting Method for y'' = f(x, y, y'))
- Eigenvalue Problem (Power Iteration for the dominant eigenvalue)

### Expression syntax

Expression-based methods accept `+ - * / ^`, parentheses, and implicit
products such as `2x`, `3sin(x)`, and `(x+1)(x-1)`. Constants include `pi`, `e`,
and `tau`. Supported functions include `sin`, `cos`, `tan`, `sec`, `csc`, `cot`,
inverse trig, hyperbolic functions, `exp`, `ln`/`log`, `log10`, `log2`, `sqrt`,
`cbrt`, `abs`, `sign`, `floor`, `ceil`, `round`, `pow`, `atan2`, `hypot`, `min`,
and `max`. Angles are radians. Expressions are parsed by a bounded recursive
descent parser; `eval` and `new Function` are never used. ODE expressions use
`x` and `y`; second-order boundary-value expressions use `x`, `y`, and `yp` for
y'.

### LaTeX support and equation preview

Every method has an **Equation preview** card with a switchable **Text /
LaTeX** view. The preview reflects the current inputs: polynomials, entered
functions, integrals with bounds, finite-difference quotients, matrix systems,
and ODEs with boundary or initial conditions. The LaTeX view is typeset with
KaTeX, loaded lazily so the initial app bundle stays small.

Expression fields accept common LaTeX input directly, including:

- `\frac{a}{b}`, `\dfrac`, `\tfrac`
- `\sqrt{x}`, `\sqrt[3]{x}`, `\sqrt[n]{x}`
- superscripts such as `x^{2}` and `e^{x}`
- `\pi`, `\tau`, `\cdot`, `\times`, `\div`, and spacing commands
- `\left( ... \right)` and `\left[ ... \right]`
- `\sin(x)`, `\cos(x)`, `\tan(x)`, `\ln(x)`, `\log_{10}(x)`, `\arcsin(x)`, and other supported function commands
- optional `$ ... $`, `$$ ... $$`, `\( ... \)`, or `\[ ... \]` delimiters

Unsupported commands and malformed groups produce inline expression errors.
Numeric fields (coefficients, matrix entries, points, and data tables) keep
their compact numeric input format and are rendered as math in the preview.

### Precision and browser arithmetic

The LaTeX view is a typeset representation of the formula being evaluated; it
does not imply exact arithmetic. Computation runs in the browser using
IEEE-754 double-precision numbers, so results are approximations:

- Expressions such as `0.1 + 0.2` or `sin(pi)` can leave tiny rounding
  residuals instead of exact mathematical values.
- The LaTeX preview shows JavaScript's shortest round-trip decimal
  representation of numeric inputs rather than hiding digits behind display
  rounding. Computed results are rounded only when displayed.
- Trigonometry uses radians and logarithms are natural. Operators are parsed by
  the app, so `^` means exponentiation rather than JavaScript bitwise XOR.
- Overflowing values become non-finite and are reported as expression or
  computation errors. Integers beyond `Number.MAX_SAFE_INTEGER` (`2^53 - 1`)
  lose precision.
- Decimal rounding shifts the decimal exponent as text instead of multiplying
  by powers of ten, avoiding artefacts such as `1.005 * 100` becoming
  `100.49999999999999`. Ties follow JavaScript `Math.round` semantics.

Both the equation preview and computed-result areas carry a short in-app note
about this browser arithmetic so a typeset formula is not mistaken for an exact
result.

### Some features

- One persistent, grouped method navigator with a method search field
- Mobile method picker that replaces the sidebar on narrow screens
- Switchable Text / LaTeX equation preview with lazily loaded KaTeX typesetting
- LaTeX-style expression input with fractions, roots, powers, Greek constants, and function commands
- Explicit floating-point precision notes and decimal-safe display rounding
- Consistent forms, primary actions, inline validation errors, and result summaries
- Progressive disclosure for expression help, rounding rules, and the values locator
- Possible-root analysis, tabulated values, and sign-change intervals for polynomials
- Configurable stopping conditions, iteration limits, and rounding rules
- Iteration, extrapolation, and sample tables with sensible display limits

### Stack

- React 19 + TypeScript 5.9 (latest supported by `typescript-eslint`)
- webpack 5 + Babel 8
- Dart Sass
- KaTeX 0.19 for LaTeX rendering (lazy-loaded async chunks)
- ESLint 10 (flat config) + Prettier 3
- Vitest 5 + GitHub Actions CI

### Requirements

- Node.js `^22.18.0` or `>=24.11.0` (see `.nvmrc`)
- npm

### Getting started

```sh
npm ci
npm start
```

The development server runs on http://localhost:3000.

### Quality checks

```sh
npm run check-types
npm run lint
npm run format:check
npm test
npm run verify   # all of the above plus the production build
npm run audit
```

CI runs `npm run verify` and `npm run audit` on every push and pull request.

### Production build

```sh
npm run build
```

The static site is written to `dist/`. Deploy it with:

```sh
npm run deploy
```

### Security

- `npm audit` reports zero known vulnerabilities, and CI fails on any new one.
- The numerical methods, input bounds, and settings sanitizers are covered by
  Vitest regression tests.
- Dependencies are pinned by `package-lock.json`; install with `npm ci`.
- The package is marked `private` to prevent accidental publishing.
- `.npmrc` disables dependency lifecycle scripts during install.
- User input is validated and bounded before it reaches parsing, iteration, or
  rendering code.

---

Created by Marq Roldan
