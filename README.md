# Numerical Methods

Simple root finder made using numerical methods with React, TypeScript, and
SCSS.

https://marqroldan.github.io/numericalmethods/

### Implemented

- Regula-Falsi
- Bisection
- Secant

### Some features

- Tabulation of values (linear)
- Possible-root analysis
- Configurable terminating conditions and rounding rules

### Stack

- React 19 + TypeScript 5.9 (latest supported by `typescript-eslint`)
- webpack 5 + Babel 8
- Dart Sass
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
