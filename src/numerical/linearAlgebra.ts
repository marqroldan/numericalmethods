import { formatVector, requireSquareMatrix } from './format';
import { NumericalError } from './types';

export interface LUDecomposition {
  L: number[][];
  U: number[][];
  /** Row permutation: row i of P*A equals row permutation[i] of A. */
  permutation: number[];
  /** Parity of the row permutation: +1 for even, -1 for odd. */
  sign: number;
  determinant: number;
}

export interface LUSolution {
  decomposition: LUDecomposition;
  solution: number[];
}

export interface IterativeRecord {
  iteration: number;
  x: number[];
  maxChange: number;
  residual: number;
}

export interface IterativeSolution {
  solution: number[];
  converged: boolean;
  iterations: number;
  history: IterativeRecord[];
}

export interface PowerIterationRecord {
  iteration: number;
  eigenvalue: number;
  residual: number;
  vector: number[];
}

export interface EigenResult {
  eigenvalue: number;
  eigenvector: number[];
  converged: boolean;
  iterations: number;
  history: PowerIterationRecord[];
}

const PIVOT_TOLERANCE = 1e-12;

const validateFiniteMatrix = (matrix: number[][], label: string) => {
  requireSquareMatrix(matrix, label);

  for (const [rowIndex, row] of matrix.entries()) {
    for (const [columnIndex, value] of row.entries()) {
      if (!Number.isFinite(value)) {
        throw new NumericalError(
          `${label} entry (${rowIndex + 1}, ${columnIndex + 1}) must be finite.`,
        );
      }
    }
  }
};

const validateVector = (vector: number[], length: number, label: string) => {
  if (!Array.isArray(vector) || vector.length !== length) {
    throw new NumericalError(
      `${label} must contain exactly ${length} numbers.`,
    );
  }

  for (const [index, value] of vector.entries()) {
    if (!Number.isFinite(value)) {
      throw new NumericalError(`${label} entry ${index + 1} must be finite.`);
    }
  }
};

export const multiplyMatrixVector = (
  matrix: number[][],
  vector: number[],
): number[] => {
  return matrix.map((row) =>
    row.reduce((sum, value, index) => sum + value * vector[index], 0),
  );
};

const maxAbsolute = (values: number[]): number =>
  values.reduce((maximum, value) => Math.max(maximum, Math.abs(value)), 0);

export const residualNorm = (
  matrix: number[][],
  vector: number[],
  rightHandSide: number[],
): number => {
  return maxAbsolute(
    multiplyMatrixVector(matrix, vector).map(
      (value, index) => value - rightHandSide[index],
    ),
  );
};

/** Doolittle LU decomposition with partial pivoting (P*A = L*U). */
export const luDecompose = (matrix: number[][]): LUDecomposition => {
  validateFiniteMatrix(matrix, 'Matrix A');
  const size = matrix.length;
  const working = matrix.map((row) => [...row]);
  const permutation = Array.from({ length: size }, (_, index) => index);
  let sign = 1;

  for (let pivotColumn = 0; pivotColumn < size; pivotColumn += 1) {
    let pivotRow = pivotColumn;
    let pivotMagnitude = Math.abs(working[pivotColumn][pivotColumn]);

    for (let row = pivotColumn + 1; row < size; row += 1) {
      const magnitude = Math.abs(working[row][pivotColumn]);
      if (magnitude > pivotMagnitude) {
        pivotMagnitude = magnitude;
        pivotRow = row;
      }
    }

    if (pivotMagnitude <= PIVOT_TOLERANCE) {
      throw new NumericalError(
        `Matrix is singular or nearly singular at column ${pivotColumn + 1}; LU decomposition cannot proceed.`,
      );
    }

    if (pivotRow !== pivotColumn) {
      [working[pivotColumn], working[pivotRow]] = [
        working[pivotRow],
        working[pivotColumn],
      ];
      [permutation[pivotColumn], permutation[pivotRow]] = [
        permutation[pivotRow],
        permutation[pivotColumn],
      ];
      sign *= -1;
    }

    for (let row = pivotColumn + 1; row < size; row += 1) {
      const factor =
        working[row][pivotColumn] / working[pivotColumn][pivotColumn];
      working[row][pivotColumn] = factor;

      for (let column = pivotColumn + 1; column < size; column += 1) {
        working[row][column] -= factor * working[pivotColumn][column];
      }
    }
  }

  const lower = Array.from({ length: size }, (_, row) =>
    Array.from({ length: size }, (_, column) => {
      if (row === column) return 1;
      return row > column ? working[row][column] : 0;
    }),
  );
  const upper = Array.from({ length: size }, (_, row) =>
    Array.from({ length: size }, (_, column) =>
      row <= column ? working[row][column] : 0,
    ),
  );
  const determinant = upper.reduce(
    (product, row, index) => product * row[index],
    sign,
  );

  return { L: lower, U: upper, permutation, sign, determinant };
};

export const solveWithLU = (
  decomposition: LUDecomposition,
  rightHandSide: number[],
): number[] => {
  const { L, U, permutation } = decomposition;
  const size = L.length;
  validateVector(rightHandSide, size, 'Right-hand side vector b');
  const permuted = permutation.map((index) => rightHandSide[index]);
  const intermediate = new Array<number>(size).fill(0);

  for (let row = 0; row < size; row += 1) {
    let value = permuted[row];
    for (let column = 0; column < row; column += 1) {
      value -= L[row][column] * intermediate[column];
    }
    intermediate[row] = value;
  }

  const solution = new Array<number>(size).fill(0);
  for (let row = size - 1; row >= 0; row -= 1) {
    let value = intermediate[row];
    for (let column = row + 1; column < size; column += 1) {
      value -= U[row][column] * solution[column];
    }
    if (Math.abs(U[row][row]) <= PIVOT_TOLERANCE) {
      throw new NumericalError('Matrix is singular; back substitution failed.');
    }
    solution[row] = value / U[row][row];
  }

  return solution;
};

export const luSolve = (matrix: number[][], b: number[]): LUSolution => {
  const decomposition = luDecompose(matrix);
  return {
    decomposition,
    solution: solveWithLU(decomposition, b),
  };
};

interface IterativeOptions {
  initialGuess?: number[];
  tolerance?: number;
  maxIterations?: number;
}

const prepareIterative = (
  matrix: number[][],
  b: number[],
  options: IterativeOptions,
) => {
  validateFiniteMatrix(matrix, 'Coefficient matrix A');
  const size = matrix.length;
  validateVector(b, size, 'Right-hand side vector b');
  const tolerance = options.tolerance ?? 1e-9;
  const maxIterations = options.maxIterations ?? 100;

  if (!Number.isFinite(tolerance) || tolerance <= 0) {
    throw new NumericalError('Tolerance must be a positive finite number.');
  }
  if (
    !Number.isInteger(maxIterations) ||
    maxIterations < 1 ||
    maxIterations > 10000
  ) {
    throw new NumericalError(
      'Maximum iterations must be an integer between 1 and 10000.',
    );
  }

  const initialGuess = options.initialGuess ?? new Array<number>(size).fill(0);
  validateVector(initialGuess, size, 'Initial guess');

  for (let row = 0; row < size; row += 1) {
    if (Math.abs(matrix[row][row]) <= PIVOT_TOLERANCE) {
      throw new NumericalError(
        `Diagonal entry a_${row + 1},${row + 1} is zero; iterative methods require non-zero diagonal entries.`,
      );
    }
  }

  return { tolerance, maxIterations, initialGuess: [...initialGuess] };
};

const solveIteratively = (
  matrix: number[][],
  b: number[],
  options: IterativeOptions,
  mode: 'jacobi' | 'seidel',
): IterativeSolution => {
  const { tolerance, maxIterations, initialGuess } = prepareIterative(
    matrix,
    b,
    options,
  );
  const size = matrix.length;
  let current = initialGuess;
  const history: IterativeRecord[] = [];
  let converged = false;

  for (let iteration = 1; iteration <= maxIterations; iteration += 1) {
    const next = [...current];
    let maxChange = 0;

    if (mode === 'jacobi') {
      for (let row = 0; row < size; row += 1) {
        let sum = b[row];
        for (let column = 0; column < size; column += 1) {
          if (column !== row) sum -= matrix[row][column] * current[column];
        }
        next[row] = sum / matrix[row][row];
        maxChange = Math.max(maxChange, Math.abs(next[row] - current[row]));
      }
    } else {
      for (let row = 0; row < size; row += 1) {
        let sum = b[row];
        for (let column = 0; column < size; column += 1) {
          if (column !== row) sum -= matrix[row][column] * next[column];
        }
        const updated = sum / matrix[row][row];
        maxChange = Math.max(maxChange, Math.abs(updated - current[row]));
        next[row] = updated;
      }
    }

    if (!next.every((value) => Number.isFinite(value))) {
      throw new NumericalError(
        `Iteration ${iteration} produced a non-finite value; the method diverged.`,
      );
    }

    const residual = residualNorm(matrix, next, b);
    history.push({ iteration, x: [...next], maxChange, residual });
    current = next;

    if (maxChange <= tolerance) {
      converged = true;
      break;
    }
  }

  return { solution: current, converged, iterations: history.length, history };
};

export const gaussJacobi = (
  matrix: number[][],
  b: number[],
  options: IterativeOptions = {},
): IterativeSolution => solveIteratively(matrix, b, options, 'jacobi');

export const gaussSeidel = (
  matrix: number[][],
  b: number[],
  options: IterativeOptions = {},
): IterativeSolution => solveIteratively(matrix, b, options, 'seidel');

interface PowerIterationOptions {
  initialVector?: number[];
  tolerance?: number;
  maxIterations?: number;
}

export const powerIteration = (
  matrix: number[][],
  options: PowerIterationOptions = {},
): EigenResult => {
  validateFiniteMatrix(matrix, 'Matrix A');
  const size = matrix.length;
  const tolerance = options.tolerance ?? 1e-9;
  const maxIterations = options.maxIterations ?? 1000;

  if (!Number.isFinite(tolerance) || tolerance <= 0) {
    throw new NumericalError('Tolerance must be a positive finite number.');
  }
  if (
    !Number.isInteger(maxIterations) ||
    maxIterations < 1 ||
    maxIterations > 10000
  ) {
    throw new NumericalError(
      'Maximum iterations must be an integer between 1 and 10000.',
    );
  }

  const initial = options.initialVector ?? new Array<number>(size).fill(1);
  validateVector(initial, size, 'Initial vector');

  const initialMax = maxAbsolute(initial);
  if (initialMax === 0) {
    throw new NumericalError('Initial vector must not be the zero vector.');
  }

  let vector = initial.map((value) => value / initialMax);
  const history: PowerIterationRecord[] = [];
  let eigenvalue = 0;
  let converged = false;

  for (let iteration = 1; iteration <= maxIterations; iteration += 1) {
    const product = multiplyMatrixVector(matrix, vector);
    let pivotIndex = 0;
    let pivotMagnitude = Math.abs(product[0]);

    for (let index = 1; index < size; index += 1) {
      const magnitude = Math.abs(product[index]);
      if (magnitude > pivotMagnitude) {
        pivotMagnitude = magnitude;
        pivotIndex = index;
      }
    }

    if (!Number.isFinite(pivotMagnitude) || pivotMagnitude <= 1e-300) {
      throw new NumericalError(
        'Matrix-vector product became zero or non-finite; power iteration cannot continue.',
      );
    }

    const scale = product[pivotIndex];
    const nextVector = product.map((value) => value / scale);
    const nextProduct = multiplyMatrixVector(matrix, nextVector);
    const dotCurrent = nextVector.reduce(
      (sum, value) => sum + value * value,
      0,
    );
    eigenvalue =
      nextVector.reduce(
        (sum, value, index) => sum + value * nextProduct[index],
        0,
      ) / dotCurrent;
    const residual = maxAbsolute(
      nextProduct.map((value, index) => value - eigenvalue * nextVector[index]),
    );

    if (!Number.isFinite(eigenvalue) || !Number.isFinite(residual)) {
      throw new NumericalError('Power iteration produced a non-finite value.');
    }

    history.push({ iteration, eigenvalue, residual, vector: [...nextVector] });
    vector = nextVector;

    if (residual <= tolerance) {
      converged = true;
      break;
    }
  }

  return {
    eigenvalue,
    eigenvector: vector,
    converged,
    iterations: history.length,
    history,
  };
};

/** Text rendering helper used by table builders. */
export const formatMatrixRows = (matrix: number[][], digits = 6): string[] =>
  matrix.map((row) => formatVector(row, digits));
