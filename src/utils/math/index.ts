import type * as MathInterfaces from './interfaces';

/** Number.prototype.toFixed accepts at most 100 digits after the decimal point. */
export const MAX_DECIMAL_PLACES = 100;

/**
 * A larger polynomial cannot be meaningfully compared against the fixed
 * iteration and tabulation budgets, and every extra coefficient multiplies
 * the work done while tabulating values.
 */
export const MAX_COEFFICIENTS = 100;

const MAX_COEFFICIENT_INPUT_LENGTH = 10_000;

export type MathOperator = (a: number, b: number) => boolean;

export const polynomialFuncFactory =
  (coefficients: MathInterfaces.ICoefficients) => (xValue: number) =>
    coefficients.reduce((acc: number, value, index) => {
      return acc + value * Math.pow(xValue, index);
    }, 0);

export const mathOperators: Record<string, MathOperator> = {
  lt: (a: number, b: number) => a < b,
  lte: (a: number, b: number) => a <= b,
  gt: (a: number, b: number) => a > b,
  gte: (a: number, b: number) => a >= b,
};

export const mathOperatorsArr = [
  {
    label: '<',
    value: 'lt',
  },
  {
    label: '<=',
    value: 'lte',
  },
];

/**
 * Normalizes a user-supplied decimal-place count to the range accepted by
 * toFixed. Values outside that range used to throw a RangeError while
 * rendering or could request an enormous zero-filled string.
 */
export const normalizeDecimalPlaces = (
  value: number | string | null | undefined,
): number => {
  const parsedValue =
    typeof value === 'number'
      ? Math.trunc(value)
      : parseInt(String(value ?? ''), 10);

  if (!Number.isFinite(parsedValue)) {
    return 0;
  }

  return Math.min(MAX_DECIMAL_PLACES, Math.max(0, parsedValue));
};

export const getDecimalPlaces = (value: number | string) => {
  const stringValue = String(value ?? '')
    .trim()
    .toLowerCase();

  if (!stringValue) {
    return 0;
  }

  const [mantissa = '', exponent] = stringValue.split('e');
  const decimalLength = mantissa.includes('.')
    ? (mantissa.split('.')[1] ?? '').length
    : 0;
  const exponentValue = exponent === undefined ? 0 : parseInt(exponent, 10);

  if (!Number.isFinite(exponentValue)) {
    return 0;
  }

  return Math.min(
    MAX_DECIMAL_PLACES,
    Math.max(0, decimalLength - exponentValue),
  );
};

export const getSignificantDigits = (value: number) => {
  if (!Number.isFinite(value)) {
    return 0;
  }

  // Remove the decimal point and leading zeros.
  const actualSignificantDigit = value
    .toString()
    .replace(/^0\.?0*|\./, '').length;

  return actualSignificantDigit + getDecimalPlaces(value);
};

/**
 * Moves a number's decimal exponent using its shortest string form. This
 * avoids binary scaling artefacts such as 1.005 * 100 becoming 100.49999999999999.
 * Returns a non-finite value when the shift overflows or underflows.
 */
const shiftDecimalExponent = (value: number, places: number): number => {
  if (value === 0) return 0;

  const [mantissa, exponent = '0'] = String(value).toLowerCase().split('e');
  return Number(`${mantissa}e${Number(exponent) + places}`);
};

/**
 * Rounds to `dp` decimal places after shifting the decimal exponent as text.
 * Ties follow Math.round (toward positive infinity), matching the legacy
 * polynomial solver's original behaviour.
 */
export const round = (value: number | string, dp = 0) => {
  if (value === null || value === undefined || value === '') {
    return 0;
  }

  const parsedValue = typeof value === 'number' ? value : parseFloat(value);

  if (!Number.isFinite(parsedValue)) {
    return parsedValue;
  }

  const decimalPlaces = normalizeDecimalPlaces(dp);
  const shifted = shiftDecimalExponent(parsedValue, decimalPlaces);

  // Extremely large values cannot be represented with additional decimals;
  // leave them unchanged rather than overflowing to Infinity or NaN.
  if (!Number.isFinite(shifted)) {
    return parsedValue;
  }

  const rounded = Math.round(shifted);
  if (rounded === 0) {
    return 0;
  }

  const result = shiftDecimalExponent(rounded, -decimalPlaces);
  return Number.isFinite(result) ? result : parsedValue;
};

/**
 * Formats a number without letting malformed settings reach toFixed, which
 * throws for non-numeric or out-of-range digit arguments.
 */
export const safeToFixed = (
  value: number | string,
  decimalPlaces: number | string,
) => {
  const parsedValue = typeof value === 'number' ? value : parseFloat(value);

  if (!Number.isFinite(parsedValue)) {
    return String(parsedValue);
  }

  const places = normalizeDecimalPlaces(decimalPlaces);
  return round(parsedValue, places).toFixed(places);
};

export const coefficientsFactory = (
  value: string,
): MathInterfaces.ICoefficients => {
  return String(value ?? '')
    .trim()
    .slice(0, MAX_COEFFICIENT_INPUT_LENGTH)
    .split(/\s+/)
    .slice(0, MAX_COEFFICIENTS)
    .reduce<number[]>((acc, val) => {
      if (val != null) {
        const parsedVal = parseFloat(val);
        if (Number.isFinite(parsedVal)) {
          acc.push(parsedVal);
        }
      }
      return acc;
    }, []);
};

export const evenReducer = (value: number) => {
  if (!Number.isFinite(value) || value < 0) {
    return [];
  }

  const values: number[] = [];
  let startValue = Math.min(Math.floor(value), MAX_COEFFICIENTS);
  while (startValue >= 0) {
    values.push(startValue);
    startValue = startValue - 2;
  }
  return values;
};

export const maxPossibleCounter = (arr: number[]) => {
  return arr.reduce(
    (acc, val, index) =>
      index !== 0 ? (arr[index - 1] > 0 != val > 0 ? acc + 1 : acc) : acc,
    0,
  );
};

export const zeroReducer = (coefficients: MathInterfaces.ICoefficients) => {
  let zeroes = 0;
  const filteredCoefficients = coefficients.slice();

  while (
    filteredCoefficients.length > 0 &&
    filteredCoefficients[filteredCoefficients.length - 1] === 0
  ) {
    zeroes = zeroes + 1;
    filteredCoefficients.pop();
  }

  return {
    zeroes,
    filteredCoefficients,
  };
};

export const countPossibleRoots = (
  coeff: MathInterfaces.ICoefficients,
): MathInterfaces.IPossibleRoots[] => {
  const { zeroes, filteredCoefficients } = zeroReducer(coeff);

  if (!filteredCoefficients.length) {
    return [];
  }

  const totalPossibleRoots = filteredCoefficients.length - 1;

  const forPositiveIteration = filteredCoefficients.filter(
    (coefficient) => coefficient !== 0,
  );
  const maxPossiblePositive = maxPossibleCounter(forPositiveIteration);
  const possiblePositive = evenReducer(maxPossiblePositive);

  const forNegativeIteration = filteredCoefficients
    .map(
      (coefficient, index) =>
        coefficient * Math.pow(-1, filteredCoefficients.length - index - 1),
    )
    .filter((coefficient) => coefficient !== 0);
  const maxPossibleNegative = maxPossibleCounter(forNegativeIteration);
  const possibleNegative = evenReducer(maxPossibleNegative);

  const possibleComplex = evenReducer(
    totalPossibleRoots % 2 ? totalPossibleRoots - 1 : totalPossibleRoots,
  );

  const possibleCombinations: MathInterfaces.IPossibleRoots[] = [];

  for (const cNum of possibleComplex) {
    for (const nNum of possibleNegative) {
      for (const pNum of possiblePositive) {
        if (cNum + nNum + pNum === totalPossibleRoots) {
          possibleCombinations.push({
            zero: zeroes,
            complex: cNum,
            negative: nNum,
            positive: pNum,
          });
        }
      }
    }
  }

  return possibleCombinations;
};
