import { describe, expect, it } from 'vitest';

import {
  METHOD_GROUPS,
  NAVIGATION_METHODS,
  filterMethodGroups,
  getActionLabel,
} from './navigation';

describe('method search and actions', () => {
  it('filters across families by label, topic, and keywords', () => {
    const simpson = filterMethodGroups('simpson');
    expect(simpson).toHaveLength(1);
    expect(simpson[0].family.id).toBe('integration');
    expect(simpson[0].methods.map((method) => method.label)).toEqual([
      "Simpson's 1/3 Rule",
      "Composite Simpson's 1/3 Rule",
      "Simpson's 3/8 Rule",
      "Composite Simpson's 3/8 Rule",
    ]);

    const complexRoots = filterMethodGroups('complex');
    expect(complexRoots).toHaveLength(1);
    expect(complexRoots[0].family.id).toBe('root');
    expect(complexRoots[0].methods.map((method) => method.id)).toEqual([
      'muller',
      'bairstow',
    ]);

    expect(filterMethodGroups('eigenvalue')).toHaveLength(1);
    expect(filterMethodGroups('definitely not a method')).toEqual([]);
    expect(filterMethodGroups('   ')).toEqual(METHOD_GROUPS);
  });

  it('gives every method an action verb appropriate to its family', () => {
    const action = (id: string) => {
      const method = NAVIGATION_METHODS.find(
        (candidate) => candidate.id === id,
      );
      if (!method) throw new Error(`Missing method ${id}`);
      return getActionLabel(method);
    };

    expect(action('bisection')).toBe('Find root');
    expect(action('newton-raphson')).toBe('Find root');
    expect(action('trapezoidal')).toBe('Integrate');
    expect(action('centered-difference')).toBe('Differentiate');
    expect(action('lagrange')).toBe('Interpolate');
    expect(action('polynomial-regression')).toBe('Fit model');
    expect(action('lu-decomposition')).toBe('Solve system');
    expect(action('euler')).toBe('Solve ODE');
    expect(action('shooting-bvp')).toBe('Solve BVP');
    expect(action('power-iteration')).toBe('Find eigenvalue');
    expect(action('gauss-seidel')).toBe('Solve system');
  });
});
