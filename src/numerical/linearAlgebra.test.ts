import { describe, expect, it } from 'vitest';

import {
  formatMatrixRows,
  gaussJacobi,
  gaussSeidel,
  luDecompose,
  luSolve,
  multiplyMatrixVector,
  powerIteration,
  residualNorm,
  solveWithLU,
} from './linearAlgebra';
import { NumericalError } from './types';

const multiplyMatrices = (left: number[][], right: number[][]) =>
  left.map((row) =>
    right[0].map((_, columnIndex) =>
      row.reduce(
        (sum, value, index) => sum + value * right[index][columnIndex],
        0,
      ),
    ),
  );

describe('LU decomposition', () => {
  it('decomposes with partial pivoting and solves a known system', () => {
    const matrix = [
      [2, 1, -1],
      [-3, -1, 2],
      [-2, 1, 2],
    ];
    const b = [8, -11, -3];
    const { decomposition, solution } = luSolve(matrix, b);

    expect(solution[0]).toBeCloseTo(2, 10);
    expect(solution[1]).toBeCloseTo(3, 10);
    expect(solution[2]).toBeCloseTo(-1, 10);

    const { L, U, permutation } = decomposition;
    const permuted = permutation.map((rowIndex) => matrix[rowIndex]);
    const product = multiplyMatrices(L, U);

    for (let row = 0; row < 3; row += 1) {
      for (let column = 0; column < 3; column += 1) {
        expect(product[row][column]).toBeCloseTo(permuted[row][column], 10);
      }
      expect(L[row][row]).toBe(1);
      for (let column = row + 1; column < 3; column += 1) {
        expect(L[row][column]).toBe(0);
        expect(U[column][row]).toBe(0);
      }
    }
  });

  it('handles row swaps and computes the determinant sign', () => {
    const { decomposition, solution } = luSolve(
      [
        [0, 1],
        [1, 0],
      ],
      [2, 3],
    );

    expect(solution).toEqual([3, 2]);
    expect(decomposition.sign).toBe(-1);
    expect(decomposition.determinant).toBeCloseTo(-1, 12);
    expect(decomposition.permutation).toEqual([1, 0]);

    const other = luDecompose([
      [4, 3],
      [6, 3],
    ]);
    expect(other.determinant).toBeCloseTo(-6, 12);

    const b = [10, 12];
    const otherSolution = solveWithLU(other, b);
    expect(otherSolution[0]).toBeCloseTo(1, 10);
    expect(otherSolution[1]).toBeCloseTo(2, 10);
  });

  it('rejects singular systems and mismatched right-hand sides', () => {
    expect(() =>
      luDecompose([
        [1, 2],
        [2, 4],
      ]),
    ).toThrow(/singular/);
    expect(() =>
      luSolve(
        [
          [1, 2],
          [3, 4],
        ],
        [1],
      ),
    ).toThrow(/exactly 2 numbers/);
    expect(() =>
      luDecompose([
        [1, 2, 3],
        [4, 5, 6],
      ]),
    ).toThrow(/square matrix/);
  });
});

describe('iterative linear solvers', () => {
  const matrix = [
    [4, 1],
    [1, 3],
  ];
  const b = [9, 7];

  it.each([
    ['Gauss-Jacobi', gaussJacobi],
    ['Gauss-Seidel', gaussSeidel],
  ])('%s converges to the known solution', (_name, solver) => {
    const result = solver(matrix, b, { tolerance: 1e-10, maxIterations: 100 });

    expect(result.converged).toBe(true);
    expect(result.solution[0]).toBeCloseTo(20 / 11, 9);
    expect(result.solution[1]).toBeCloseTo(19 / 11, 9);
    expect(result.iterations).toBeGreaterThan(0);
    expect(result.history).toHaveLength(result.iterations);
    expect(residualNorm(matrix, result.solution, b)).toBeLessThan(1e-9);
  });

  it('handles a 3x3 system with an initial guess', () => {
    const system = [
      [10, -1, 2],
      [-1, 11, -1],
      [2, -1, 10],
    ];
    const expected = [1, 2, -1];
    const rightHandSide = multiplyMatrixVector(system, expected);

    for (const solver of [gaussJacobi, gaussSeidel]) {
      const result = solver(system, rightHandSide, {
        initialGuess: [0, 0, 0],
        tolerance: 1e-10,
        maxIterations: 200,
      });

      expect(result.converged).toBe(true);
      expect(result.solution[0]).toBeCloseTo(1, 8);
      expect(result.solution[1]).toBeCloseTo(2, 8);
      expect(result.solution[2]).toBeCloseTo(-1, 8);
    }
  });

  it('reports non-convergence when the iteration limit is reached', () => {
    const result = gaussJacobi(
      [
        [1, 3],
        [4, 1],
      ],
      [1, 1],
      { tolerance: 1e-12, maxIterations: 5 },
    );

    expect(result.converged).toBe(false);
    expect(result.iterations).toBe(5);
    expect(result.history).toHaveLength(5);
  });

  it('validates matrix, vector, diagonals, and options', () => {
    expect(() => gaussJacobi([[1, 2, 3]], [1, 2, 3])).toThrow(/square matrix/);
    expect(() => gaussJacobi(matrix, [1])).toThrow(/exactly 2 numbers/);
    expect(() =>
      gaussJacobi(
        [
          [0, 1],
          [1, 1],
        ],
        [1, 2],
      ),
    ).toThrow(/Diagonal entry/);
    expect(() => gaussJacobi(matrix, b, { tolerance: 0 })).toThrow(/Tolerance/);
    expect(() => gaussSeidel(matrix, b, { maxIterations: 0 })).toThrow(
      /Maximum iterations/,
    );
    expect(() => gaussJacobi(matrix, b, { initialGuess: [0] })).toThrow(
      /Initial guess/,
    );
  });
});

describe('power iteration', () => {
  it('finds the dominant eigenvalue and an eigenvector', () => {
    const matrix = [
      [4, 1],
      [2, 3],
    ];
    const result = powerIteration(matrix, {
      initialVector: [1, 0],
      tolerance: 1e-10,
      maxIterations: 1000,
    });

    expect(result.converged).toBe(true);
    expect(result.eigenvalue).toBeCloseTo(5, 8);
    expect(result.eigenvector[0]).toBeCloseTo(1, 8);
    expect(result.eigenvector[1]).toBeCloseTo(1, 8);

    const product = multiplyMatrixVector(matrix, result.eigenvector);
    const residual = Math.max(
      ...product.map((value, index) =>
        Math.abs(value - result.eigenvalue * result.eigenvector[index]),
      ),
    );
    expect(residual).toBeLessThan(1e-8);
    expect(result.history.length).toBe(result.iterations);
  });

  it('handles a negative dominant eigenvalue', () => {
    const result = powerIteration(
      [
        [-4, 0],
        [0, 1],
      ],
      { initialVector: [1, 1], tolerance: 1e-10, maxIterations: 1000 },
    );

    expect(result.converged).toBe(true);
    expect(result.eigenvalue).toBeCloseTo(-4, 8);
    expect(result.eigenvector[0]).toBeCloseTo(1, 8);
    expect(result.eigenvector[1]).toBeCloseTo(0, 8);
  });

  it('validates the matrix, initial vector, and iteration options', () => {
    expect(() => powerIteration([[1, 2, 3]])).toThrow(NumericalError);
    expect(() =>
      powerIteration(
        [
          [1, 2],
          [3, 4],
        ],
        { initialVector: [0, 0] },
      ),
    ).toThrow(/zero vector/);
    expect(() =>
      powerIteration(
        [
          [1, 2],
          [3, 4],
        ],
        { initialVector: [1] },
      ),
    ).toThrow(/exactly 2 numbers/);
    expect(() =>
      powerIteration([
        [0, 0],
        [0, 0],
      ]),
    ).toThrow(/zero or non-finite/);
    const unconverged = powerIteration(
      [
        [4, 1],
        [2, 3],
      ],
      { initialVector: [1, 0], maxIterations: 1, tolerance: 1e-12 },
    );
    expect(unconverged.converged).toBe(false);
    expect(unconverged.iterations).toBe(1);
  });
});

describe('matrix formatting', () => {
  it('formats matrix rows compactly', () => {
    expect(
      formatMatrixRows([
        [1, 2.5],
        [0, -0],
      ]),
    ).toEqual(['[1, 2.5]', '[0, 0]']);
  });
});
