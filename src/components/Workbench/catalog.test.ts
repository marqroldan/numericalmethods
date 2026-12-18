import { describe, expect, it } from 'vitest';

import { METHODS, getInitialValues } from './catalog';
import { METHOD_GROUPS, NAVIGATION_METHODS } from './navigation';

describe('Method catalog', () => {
  it('registers unique expression methods with defaults', () => {
    const ids = METHODS.map((method) => method.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(NAVIGATION_METHODS).toHaveLength(METHODS.length + 3);
  });

  it.each(METHODS.map((method) => [method.label, method] as const))(
    '%s runs with its default inputs',
    (_label, method) => {
      const result = method.run(getInitialValues(method));

      expect(result.summary.length).toBeGreaterThan(0);
      for (const item of result.summary) {
        expect(item.label.length).toBeGreaterThan(0);
        expect(item.value.length).toBeGreaterThan(0);
      }

      for (const table of result.tables ?? []) {
        expect(table.columns.length).toBeGreaterThan(0);
        for (const row of table.rows) {
          expect(row.length).toBeLessThanOrEqual(table.columns.length);
        }
      }
    },
  );
});

describe('Unified method navigation', () => {
  it('groups every method once and puts polynomial root-finders first', () => {
    const seen = new Set<string>();

    for (const group of METHOD_GROUPS) {
      expect(group.methods.length).toBeGreaterThan(0);
      for (const method of group.methods) {
        expect(method.family).toBe(group.family.id);
        expect(seen.has(method.id)).toBe(false);
        seen.add(method.id);
      }
    }

    expect(seen.size).toBe(NAVIGATION_METHODS.length);
    expect(METHOD_GROUPS[0].family.label).toBe('Root Finding');
    expect(METHOD_GROUPS[0].methods.map((method) => method.label)).toEqual([
      'Bisection',
      'Regula Falsi',
      'Secant',
      'Newton-Raphson',
      'Fixed-Point Iteration',
      "Muller's Method",
      "Bairstow's Method",
    ]);
  });

  it('uses concise, recognizable method names', () => {
    const labels = Object.fromEntries(
      NAVIGATION_METHODS.map((method) => [method.id, method.label]),
    );
    expect(labels.bisection).toBe('Bisection');
    expect(labels['newton-raphson']).toBe('Newton-Raphson');
    expect(labels['shooting-bvp']).toBe('Shooting Method (BVP)');
  });
});
