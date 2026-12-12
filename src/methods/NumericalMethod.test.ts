import { describe, expect, it, vi } from 'vitest';

import Bisection from './bisection';
import type NumericalMethod from './NumericalMethod';
import RegulaFalsi from './regulafalsi';
import Secant from './secant';

type MethodConstructor = new () => NumericalMethod;

const METHODS: Array<[string, MethodConstructor]> = [
  ['Bisection', Bisection],
  ['Secant', Secant],
  ['RegulaFalsi', RegulaFalsi],
];

const configure = (method: NumericalMethod) => {
  method.coefficients = '1 -4 1 -10';
  method.terminatingCondition = 'lte';
  method.terminatingConditionValue = '0.00001';
  method.limit = '100';
  method.roundingRules = {
    smallestNumber: '5',
    largestNumber: '5',
    derivedNumber: '5',
    f_smallestNumber: '6',
    f_largestNumber: '6',
    f_derivedNumber: '6',
  };
};

describe.each(METHODS)('%s', (_name, Method) => {
  it('computes numeric, bounded iterations for a cubic root', () => {
    const method = new Method();
    configure(method);
    method.process('4', '5');

    expect(method.errorList).toEqual([]);
    expect(method.iterations.length).toBeGreaterThan(0);

    const numericIterations = method.iterations.filter(
      (iteration) => 'derivedNumber' in iteration,
    ) as Array<{ derivedNumber: number }>;

    expect(numericIterations.length).toBeGreaterThan(0);
    for (const iteration of numericIterations) {
      expect(Number.isFinite(iteration.derivedNumber)).toBe(true);
    }
  });
});

describe('NumericalMethod guards', () => {
  it('falls back when the terminating condition is a prototype key', () => {
    const method = new Bisection();
    method.terminatingCondition = 'constructor';

    expect(method.terminatingCondition).toBe('lte');
  });

  it('clamps the iteration limit to a render-safe maximum', () => {
    const method = new Bisection();

    method.limit = '999999';
    expect(method.limit).toBe('999');

    method.limit = '0';
    expect(method.limit).toBe('0');
  });

  it('sanitizes rounding rules instead of storing strings', () => {
    const method = new Bisection();

    method.roundingRules = {
      smallestNumber: '9999',
      largestNumber: '-5',
      derivedNumber: 'not-a-number',
      f_smallestNumber: '3.9',
    };

    expect(method.roundingRules.smallestNumber).toBe(100);
    expect(method.roundingRules.largestNumber).toBe(0);
    expect(method.roundingRules.derivedNumber).toBe(4);
    expect(method.roundingRules.f_smallestNumber).toBe(3);
  });

  it('caps the coefficient count', () => {
    const method = new Bisection();

    method.coefficients = Array.from({ length: 150 }, (_, index) => index + 1);

    expect(method.coefficients).toHaveLength(100);
  });

  it('rejects invalid terminating condition values', () => {
    const method = new Bisection();

    expect(() => {
      method.terminatingConditionValue = 'not-a-number';
    }).toThrow(/Bad value/);
  });

  it('rejects equal bounds before iterating', () => {
    const method = new Bisection();
    const errorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    configure(method);

    expect(() => method.process('4', '4')).toThrow('Initial checking failure');
    errorSpy.mockRestore();
  });

  it('resets the iteration counter between runs', () => {
    const method = new Bisection();
    configure(method);

    method.process('4', '5');
    const firstRunLength = method.iterations.length;

    method.process('4', '5');

    expect(method.iterations.length).toBe(firstRunLength);
  });
});
