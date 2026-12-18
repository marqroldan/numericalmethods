import { FAMILIES, METHODS } from './catalog';
import { POLYNOMIAL_METHODS } from './polynomialRoot';
import type { PolynomialMethodDefinition } from './polynomialRoot';
import type { FamilyDefinition, FamilyId, MethodDefinition } from './types';

export type NavigationMethod =
  | (PolynomialMethodDefinition & { source: 'polynomial' })
  | (MethodDefinition & { source: 'expression' });

export interface MethodGroup {
  family: FamilyDefinition;
  methods: NavigationMethod[];
}

/**
 * One ordered catalogue for the whole app: the legacy polynomial root-finders
 * live beside the expression-based root-finders and every other family.
 */
export const NAVIGATION_METHODS: NavigationMethod[] = [
  ...POLYNOMIAL_METHODS.map((method) => ({
    ...method,
    source: 'polynomial' as const,
  })),
  ...METHODS.map((method) => ({
    ...method,
    source: 'expression' as const,
  })),
];

export const METHOD_GROUPS: MethodGroup[] = FAMILIES.map((family) => ({
  family,
  methods: NAVIGATION_METHODS.filter((method) => method.family === family.id),
}));

const FAMILY_ACTIONS: Record<FamilyId, string> = {
  root: 'Find root',
  integration: 'Integrate',
  differentiation: 'Differentiate',
  interpolation: 'Fit model',
  linearSystems: 'Solve system',
  ode: 'Solve ODE',
};

const METHOD_ACTIONS: Partial<Record<string, string>> = {
  lagrange: 'Interpolate',
  'newton-divided-difference': 'Interpolate',
  'shooting-bvp': 'Solve BVP',
  'power-iteration': 'Find eigenvalue',
};

/** Short, specific verb for each method's primary action button. */
export const getActionLabel = (method: NavigationMethod): string =>
  METHOD_ACTIONS[method.id] ?? FAMILY_ACTIONS[method.family];

export const filterMethodGroups = (query: string): MethodGroup[] => {
  const needle = query.trim().toLowerCase();

  if (!needle) return METHOD_GROUPS;

  return METHOD_GROUPS.map((group) => ({
    family: group.family,
    methods: group.methods.filter((method) =>
      `${method.label} ${group.family.label} ${method.description}`
        .toLowerCase()
        .includes(needle),
    ),
  })).filter((group) => group.methods.length > 0);
};
