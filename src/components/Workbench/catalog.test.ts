import { describe, expect, it } from 'vitest';

import { FAMILIES, METHODS, getFamily, getInitialValues } from './catalog';

describe('Workbench catalog', () => {
  it('registers unique methods and families with defaults', () => {
    const ids = METHODS.map((method) => method.id);
    expect(new Set(ids).size).toBe(ids.length);

    for (const family of FAMILIES) {
      const methods = METHODS.filter((method) => method.family === family.id);
      expect(methods.length).toBeGreaterThan(0);
      expect(getFamily(family.id).id).toBe(family.id);
    }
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
