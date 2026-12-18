import Bisection from '@Methods/bisection';
import { ERROR_MESSAGES } from '@Methods/constants';
import type {
  IterationError,
  IterationObject,
  IterationValue,
  default as NumericalMethod,
} from '@Methods/NumericalMethod';
import RegulaFalsi from '@Methods/regulafalsi';
import Secant from '@Methods/secant';
import {
  MAX_COEFFICIENTS,
  getDecimalPlaces,
  polynomialFuncFactory,
  round,
  safeToFixed,
} from '@Utils/math';
import {
  NumericalError,
  formatPolynomial,
  parseNumberList,
  requireInteger,
  requireNumber,
} from '@Numerical';
import type { NumericalResult, NumericalTable } from '@Numerical';

import { limitRows } from './catalog';
import type { FamilyId } from './types';

export type PolynomialMethodId = 'bisection' | 'regulafalsi' | 'secant';

export interface PolynomialMethodDefinition {
  id: PolynomialMethodId;
  family: FamilyId;
  label: string;
  description: string;
}

export const POLYNOMIAL_METHODS: readonly PolynomialMethodDefinition[] = [
  {
    id: 'bisection',
    family: 'root',
    label: 'Bisection',
    description:
      'Repeatedly halves an interval whose endpoints bracket a root. Requires f(x₀) and f(x₁) to have opposite signs (or one endpoint to be a root).',
  },
  {
    id: 'regulafalsi',
    family: 'root',
    label: 'Regula Falsi',
    description:
      'Uses linear interpolation between the endpoints of a sign-changing interval (the false-position method) to estimate the root.',
  },
  {
    id: 'secant',
    family: 'root',
    label: 'Secant',
    description:
      'Uses two starting values as secant-line seeds. Unlike bracketing methods, the seeds do not need to enclose a root.',
  },
];

export const ROUNDING_FIELDS = [
  { name: 'roundingSmallest', shortLabel: 'x₀', rule: 'smallestNumber' },
  { name: 'roundingDerived', shortLabel: 'x₂', rule: 'derivedNumber' },
  { name: 'roundingLargest', shortLabel: 'x₁', rule: 'largestNumber' },
  { name: 'roundingFSmallest', shortLabel: 'f(x₀)', rule: 'f_smallestNumber' },
  { name: 'roundingFDerived', shortLabel: 'f(x₂)', rule: 'f_derivedNumber' },
  { name: 'roundingFLargest', shortLabel: 'f(x₁)', rule: 'f_largestNumber' },
] as const;

type RoundingFieldName = (typeof ROUNDING_FIELDS)[number]['name'];

export const roundingFromTolerance = (
  tolerance: string,
): Record<RoundingFieldName, string> => {
  const places = getDecimalPlaces(tolerance);
  const boundPlaces = String(places);
  const functionPlaces = String(Math.min(100, places + 1));

  return {
    roundingSmallest: boundPlaces,
    roundingDerived: boundPlaces,
    roundingLargest: boundPlaces,
    roundingFSmallest: functionPlaces,
    roundingFDerived: functionPlaces,
    roundingFLargest: functionPlaces,
  };
};

export const createPolynomialFormValues = (): Record<string, string> => {
  const tolerance = '0.00001';

  return {
    coefficients: '1 -4 1 -10',
    lowerBound: '4',
    upperBound: '5',
    stoppingRule: 'lte',
    tolerance,
    iterationLimit: '100',
    ...roundingFromTolerance(tolerance),
  };
};

const METHOD_CLASSES: Record<PolynomialMethodId, new () => NumericalMethod> = {
  bisection: Bisection,
  regulafalsi: RegulaFalsi,
  secant: Secant,
};

interface LegacySettings {
  smallestNumber: number;
  largestNumber: number;
  derivedNumber: number;
  f_smallestNumber: number;
  f_largestNumber: number;
  f_derivedNumber: number;
  decimalNumbers: number;
}

const isNumericRow = (item: IterationObject): item is IterationValue =>
  'derivedNumber' in item;

const isErrorRow = (item: IterationObject): item is IterationError =>
  'error' in item;

const textOf = (values: Record<string, string>, name: string): string =>
  values[name] ?? '';

/**
 * Adapter between the legacy polynomial root-finding engine and the unified
 * Method Lab result format. The legacy engine remains the source of truth for
 * iteration, rounding, and stopping rules.
 */
export const runPolynomialRoot = (
  methodId: PolynomialMethodId,
  values: Record<string, string>,
): NumericalResult => {
  let coefficients: number[];
  let lowerBound: number;
  let upperBound: number;
  let tolerance: number;
  let iterationLimit: number;
  const roundingRules: Record<string, string> = {};

  try {
    coefficients = parseNumberList(
      textOf(values, 'coefficients'),
      'Coefficients',
    );

    if (coefficients.length > MAX_COEFFICIENTS) {
      throw new NumericalError(
        `This solver supports at most ${MAX_COEFFICIENTS} coefficients (received ${coefficients.length}).`,
      );
    }
    if (coefficients.every((coefficient) => coefficient === 0)) {
      throw new NumericalError(
        'The polynomial cannot be zero. Enter at least one non-zero coefficient.',
      );
    }

    lowerBound = requireNumber(
      textOf(values, 'lowerBound'),
      'First endpoint x₀',
    );
    upperBound = requireNumber(
      textOf(values, 'upperBound'),
      'Second endpoint x₁',
    );

    if (lowerBound === upperBound) {
      throw new NumericalError(
        'The endpoints x₀ and x₁ must be different so there is an interval or two distinct seeds.',
      );
    }

    const stoppingRule = textOf(values, 'stoppingRule').trim();
    if (stoppingRule !== 'lt' && stoppingRule !== 'lte') {
      throw new NumericalError(
        'Choose a stopping rule: less than (<) or at most (≤).',
      );
    }

    tolerance = requireNumber(textOf(values, 'tolerance'), 'Tolerance');
    if (tolerance <= 0) {
      throw new NumericalError('Tolerance must be greater than 0.');
    }

    iterationLimit = requireInteger(
      textOf(values, 'iterationLimit'),
      'Iteration limit',
      { min: 1, max: 1000 },
    );

    for (const field of ROUNDING_FIELDS) {
      const decimalPlaces = requireInteger(
        textOf(values, field.name),
        `Rounding places for ${field.shortLabel}`,
        { min: 0, max: 100 },
      );
      roundingRules[field.rule] = String(decimalPlaces);
    }
  } catch (caught) {
    if (caught instanceof NumericalError) {
      throw caught;
    }
    throw new NumericalError(
      caught instanceof Error ? caught.message : String(caught),
    );
  }

  const method = new METHOD_CLASSES[methodId]();

  try {
    method.coefficients = coefficients;
    method.terminatingCondition = textOf(values, 'stoppingRule').trim();
    method.terminatingConditionValue = String(tolerance);
    method.limit = String(iterationLimit);
    method.roundingRules = roundingRules;
    method.process(String(lowerBound), String(upperBound));
  } catch (caught) {
    if (method.errorList.length) {
      throw new NumericalError(method.errorList.join(' '));
    }
    throw new NumericalError(
      caught instanceof Error ? caught.message : String(caught),
    );
  }

  const settings = method.settings as unknown as LegacySettings;
  const numericRows = method.iterations.filter(isNumericRow);
  const errorRows = method.iterations.filter(isErrorRow);
  const notes = errorRows.map((row) => {
    const message =
      (ERROR_MESSAGES as Record<string, string>)[row.error] ??
      String(row.error);
    return message.endsWith('.') ? message : `${message}.`;
  });
  const lastRow = numericRows[numericRows.length - 1];
  const rootFound =
    lastRow !== undefined &&
    Math.abs(round(lastRow.f_derivedNumber, settings.f_derivedNumber)) === 0;
  const status =
    lastRow === undefined
      ? 'No estimate'
      : rootFound
        ? 'Root found'
        : notes.length
          ? 'Stopped early'
          : 'Tolerance satisfied';

  const summary = [
    {
      label: 'Root estimate x₂',
      value: lastRow
        ? safeToFixed(lastRow.derivedNumber, settings.derivedNumber)
        : '—',
    },
    {
      label: 'Residual f(x₂)',
      value: lastRow
        ? safeToFixed(lastRow.f_derivedNumber, settings.f_derivedNumber)
        : '—',
    },
    { label: 'Iterations', value: String(numericRows.length) },
    { label: 'Status', value: status },
  ];

  const tables: NumericalTable[] = [];

  if (numericRows.length) {
    const iterationRows = numericRows.map((row) => {
      const rowIsRoot =
        Math.abs(round(row.f_derivedNumber, settings.f_derivedNumber)) === 0;
      const roundedSmallestError = round(
        row.errorValues.smallest,
        settings.decimalNumbers,
      );
      const roundedLargestError = round(
        row.errorValues.largest,
        settings.decimalNumbers,
      );
      let updateNote = '—';

      if (rowIsRoot) {
        updateNote = 'x₂ is a root';
      } else if (row.track === 'left') {
        updateNote = `x₀ updated · eA = ${roundedSmallestError}`;
      } else if (row.track === 'right') {
        updateNote = `x₁ updated · eA = ${roundedLargestError}`;
      }

      return [
        row.iterationNumber,
        safeToFixed(row.smallestNumber, settings.smallestNumber),
        safeToFixed(row.derivedNumber, settings.derivedNumber),
        safeToFixed(row.largestNumber, settings.largestNumber),
        safeToFixed(row.f_smallestNumber, settings.f_smallestNumber),
        safeToFixed(row.f_derivedNumber, settings.f_derivedNumber),
        safeToFixed(row.f_largestNumber, settings.f_largestNumber),
        updateNote,
      ];
    });

    tables.push({
      title: 'Iteration table',
      columns: ['k', 'x₀', 'x₂', 'x₁', 'f(x₀)', 'f(x₂)', 'f(x₁)', 'Update'],
      rows: limitRows(iterationRows, notes),
    });
  }

  return { summary, tables, notes };
};

export interface PolynomialTableRow {
  x: number;
  y: number;
}

export interface PolynomialSignChange {
  left: PolynomialTableRow;
  right: PolynomialTableRow;
}

const parseRangeValue = (raw: string): number => {
  const text = raw.trim();
  if (!text) return Number.NaN;
  return Number(text);
};

const MAX_TABULATED_ABSOLUTE_VALUE = 1000;

/** Tabulate a polynomial at unit-spaced x values and find sign changes. */
export const tabulatePolynomial = (
  coefficientsDescending: number[],
  minRaw: string,
  maxRaw: string,
): {
  values: PolynomialTableRow[];
  signChanges: PolynomialSignChange[];
} | null => {
  if (!coefficientsDescending.length) return null;

  const parsedMin = parseRangeValue(minRaw);
  const parsedMax = parseRangeValue(maxRaw);

  if (!Number.isFinite(parsedMin) || !Number.isFinite(parsedMax)) {
    return null;
  }

  const min = Math.max(
    -MAX_TABULATED_ABSOLUTE_VALUE,
    Math.min(MAX_TABULATED_ABSOLUTE_VALUE, Math.min(parsedMin, parsedMax)),
  );
  const max = Math.max(
    -MAX_TABULATED_ABSOLUTE_VALUE,
    Math.min(MAX_TABULATED_ABSOLUTE_VALUE, Math.max(parsedMin, parsedMax)),
  );
  const evaluate = polynomialFuncFactory([...coefficientsDescending].reverse());
  const values: PolynomialTableRow[] = [];
  const signChanges: PolynomialSignChange[] = [];
  let previous: PolynomialTableRow | undefined;

  for (let index = 0; index <= MAX_TABULATED_ABSOLUTE_VALUE * 2; index += 1) {
    const x = min + index;
    if (x > max + 1e-9) break;
    const y = evaluate(x);
    const row: PolynomialTableRow = { x, y: Object.is(y, -0) ? 0 : y };

    if (previous && previous.y > 0 !== row.y > 0) {
      signChanges.push({ left: previous, right: row });
    }

    values.push(row);
    previous = row;
  }

  return { values, signChanges };
};

/** Parse coefficients for live previews without throwing while typing. */
export const previewPolynomial = (
  raw: string,
): { coefficientsDescending: number[]; expression: string } | null => {
  try {
    const coefficientsDescending = parseNumberList(raw, 'Coefficients');
    if (!coefficientsDescending.length) return null;
    return {
      coefficientsDescending,
      expression: formatPolynomial(
        [...coefficientsDescending].reverse(),
        'x',
        10,
      ),
    };
  } catch {
    return null;
  }
};
