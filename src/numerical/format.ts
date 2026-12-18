import { NumericalError } from './types';

/** Formats a number for compact display in summaries and tables. */
export const formatNumber = (value: number, digits = 6): string => {
  if (!Number.isFinite(value)) {
    return String(value);
  }

  if (Object.is(value, -0)) {
    return '0';
  }

  const safeDigits = Math.min(12, Math.max(0, Math.trunc(digits)));
  const absoluteValue = Math.abs(value);

  if (absoluteValue !== 0 && (absoluteValue < 1e-4 || absoluteValue >= 1e9)) {
    return value
      .toExponential(safeDigits)
      .replace(/\.?0+e/, 'e')
      .replace('e+', 'e');
  }

  const fixed = value.toFixed(safeDigits);
  const trimmed = fixed.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');

  return trimmed === '-0' ? '0' : trimmed;
};

export const formatVector = (values: number[], digits = 6): string => {
  return `[${values.map((value) => formatNumber(value, digits)).join(', ')}]`;
};

/**
 * Formats polynomial coefficients given in ascending order
 * (c0 + c1*x + c2*x^2 + ...).
 */
export const formatPolynomial = (
  coefficients: number[],
  variable = 'x',
  digits = 6,
): string => {
  const terms: string[] = [];

  const roundingDigits = Math.min(10, Math.max(0, Math.trunc(digits)));

  for (let index = coefficients.length - 1; index >= 0; index -= 1) {
    const rawCoefficient = coefficients[index];
    const coefficient = Number(rawCoefficient.toFixed(roundingDigits));
    const formatted = formatNumber(coefficient, digits);

    if (formatted === '0') {
      continue;
    }

    const negative = coefficient < 0;
    const absoluteValue = Math.abs(coefficient);
    const magnitude = formatNumber(absoluteValue, digits);
    const magnitudeText = absoluteValue === 1 && index > 0 ? '' : magnitude;

    let variableText = '';
    if (index === 1) {
      variableText = variable;
    } else if (index > 1) {
      variableText = `${variable}^${index}`;
    }

    const body = `${magnitudeText}${variableText}` || magnitude;

    if (terms.length === 0) {
      terms.push(`${negative ? '-' : ''}${body}`);
    } else {
      terms.push(` ${negative ? '-' : '+'} ${body}`);
    }
  }

  return terms.length ? terms.join('') : '0';
};

/** Parses a single finite decimal number, rejecting blanks and junk. */
export const requireNumber = (
  raw: string | number | null | undefined,
  label: string,
): number => {
  const text = typeof raw === 'number' ? String(raw) : String(raw ?? '').trim();

  if (!text) {
    throw new NumericalError(`${label} is required.`);
  }

  const value = Number(text.replace(/,/g, ''));

  if (!Number.isFinite(value)) {
    throw new NumericalError(
      `${label} must be a finite number (received "${text}").`,
    );
  }

  return value;
};

export const requireInteger = (
  raw: string | number | null | undefined,
  label: string,
  options: { min?: number; max?: number; multipleOf?: number } = {},
): number => {
  const value = requireNumber(raw, label);

  if (!Number.isInteger(value)) {
    throw new NumericalError(
      `${label} must be an integer (received ${value}).`,
    );
  }

  if (options.min !== undefined && value < options.min) {
    throw new NumericalError(
      `${label} must be at least ${options.min} (received ${value}).`,
    );
  }

  if (options.max !== undefined && value > options.max) {
    throw new NumericalError(
      `${label} must be at most ${options.max} (received ${value}).`,
    );
  }

  if (options.multipleOf !== undefined && value % options.multipleOf !== 0) {
    throw new NumericalError(
      `${label} must be a multiple of ${options.multipleOf} (received ${value}).`,
    );
  }

  return value;
};

/** Parses a comma/whitespace separated list of finite numbers. */
export const parseNumberList = (raw: string, label: string): number[] => {
  const text = String(raw ?? '').trim();

  if (!text) {
    throw new NumericalError(`${label} is required.`);
  }

  const tokens = text.split(/[\s,]+/).filter(Boolean);

  return tokens.map((token, index) =>
    requireNumber(token, `${label} entry ${index + 1}`),
  );
};

/**
 * Parses rows separated by newlines or semicolons and cells separated by
 * whitespace or commas. Validates that every row has the same number of
 * finite numeric cells.
 */
export const parseNumericTable = (
  raw: string,
  label: string,
  expectedColumns?: number,
): number[][] => {
  const lines = String(raw ?? '')
    .split(/\r?\n|;/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (!lines.length) {
    throw new NumericalError(`${label} requires at least one row of numbers.`);
  }

  const rows = lines.map((line, rowIndex) => {
    const cells = line.split(/[\s,]+/).filter(Boolean);

    if (cells.length === 0) {
      throw new NumericalError(`${label} row ${rowIndex + 1} is empty.`);
    }

    if (expectedColumns !== undefined && cells.length !== expectedColumns) {
      throw new NumericalError(
        `${label} row ${rowIndex + 1}: expected ${expectedColumns} values, received ${cells.length}.`,
      );
    }

    return cells.map((cell, columnIndex) =>
      requireNumber(
        cell,
        `${label} row ${rowIndex + 1}, column ${columnIndex + 1}`,
      ),
    );
  });

  const columnCount = rows[0].length;

  for (const [rowIndex, row] of rows.entries()) {
    if (row.length !== columnCount) {
      throw new NumericalError(
        `${label} row ${rowIndex + 1}: expected ${columnCount} values, received ${row.length}.`,
      );
    }
  }

  return rows;
};

export const parseMatrix = (raw: string, label = 'Matrix'): number[][] => {
  return parseNumericTable(raw, label);
};

export const requireSquareMatrix = (matrix: number[][], label: string) => {
  const size = matrix.length;

  if (size === 0 || matrix.some((row) => row.length !== size)) {
    throw new NumericalError(`${label} must be a non-empty square matrix.`);
  }

  return size;
};

export const assertFiniteValue = (value: number, label: string): number => {
  if (!Number.isFinite(value)) {
    throw new NumericalError(`${label} produced a non-finite value.`);
  }

  return value;
};
