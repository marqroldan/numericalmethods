import { ERROR_CONSTANTS } from './constants';
import * as MathUtils from '@Utils/math';

export interface IterationError {
  iterationNumber: number;
  error: keyof typeof ERROR_CONSTANTS;
}

export interface AbsoluteErrors {
  smallest: number;
  largest: number;
  fromZero: number;
}

export type IterationTrack = 'left' | 'center' | 'right';
export interface IterationResult {
  [key: string]: any;
  track: IterationTrack;
  errorValues: AbsoluteErrors;
  smallestNumber: number;
  largestNumber: number;
  derivedNumber: number;
  f_smallestNumber: number;
  f_largestNumber: number;
  f_derivedNumber: number;
}

export interface IterationValue extends IterationResult {
  [key: string]: any;
  iterationNumber: number;
}

export interface TerminatingConditions {
  [key: string]: any;
  terminatingCondition: keyof typeof MathUtils.mathOperators;
  terminatingConditionValue: number;
  decimalNumbers: number;
}

export type MethodSettings =
  TerminatingConditions | Omit<IterationResult, 'errorValues'>;

export type IterationObject = IterationValue | IterationError | IterationResult;

const DEFAULT_ITERATION_LIMIT = 99;
const MAX_ITERATIONS = 1_000;
const MAX_TERMINATING_CONDITION_INPUT_LENGTH = 32;

export default class NumericalMethod {
  protected _errorList: string[] = [];

  /**
   * Whether the two starting values must bracket a sign change. Methods that
   * only use the starting values as seeds (Secant) opt out.
   */
  protected requiresSignChange = true;

  private _terminatingCondition: keyof typeof MathUtils.mathOperators = 'lte';
  protected terminatingOperation =
    MathUtils.mathOperators[this._terminatingCondition];

  get terminatingCondition() {
    return this._terminatingCondition;
  }

  set terminatingCondition(operator: keyof typeof MathUtils.mathOperators) {
    const nextOperator = Object.prototype.hasOwnProperty.call(
      MathUtils.mathOperators,
      operator,
    )
      ? MathUtils.mathOperators[operator]
      : undefined;

    if (typeof nextOperator === 'function') {
      this._terminatingCondition = operator;
      this.terminatingOperation = nextOperator;
      return;
    }
    this._terminatingCondition = 'lte';
    this.terminatingOperation = MathUtils.mathOperators.lte;
  }

  protected _roundingRules: Omit<IterationResult, 'errorValues'> = {
    smallestNumber: 4,
    largestNumber: 4,
    derivedNumber: 4,
    f_smallestNumber: 4,
    f_largestNumber: 4,
    f_derivedNumber: 4,
  };

  get roundingRules() {
    return this._roundingRules;
  }

  set roundingRules(
    value: number | Partial<Record<string, string | number>> | null,
  ) {
    const sanitize = (raw: unknown, fallback: number) => {
      const parsedValue =
        typeof raw === 'number'
          ? Math.trunc(raw)
          : typeof raw === 'string'
            ? parseInt(raw, 10)
            : Number.NaN;

      if (!Number.isFinite(parsedValue)) {
        return fallback;
      }

      return Math.min(MathUtils.MAX_DECIMAL_PLACES, Math.max(0, parsedValue));
    };

    if (typeof value === 'number') {
      const parsedValue = sanitize(value, 4);
      for (const roundingRuleKey of Object.keys(this._roundingRules)) {
        this._roundingRules[roundingRuleKey] = parsedValue;
      }
      return;
    }

    if (value && typeof value === 'object') {
      for (const roundingRuleKey of Object.keys(this._roundingRules)) {
        if (Object.prototype.hasOwnProperty.call(value, roundingRuleKey)) {
          this._roundingRules[roundingRuleKey] = sanitize(
            value[roundingRuleKey],
            this._roundingRules[roundingRuleKey],
          );
        }
      }
    }
  }

  decimalTCValue = 4;

  private _terminatingConditionValueString = '0.0001';
  private _terminatingConditionValue = 0.0001;

  get terminatingConditionValue() {
    return this._terminatingConditionValue;
  }

  set terminatingConditionValue(value: number | string) {
    const stringValue =
      typeof value === 'string' ? value.trim() : String(value);
    const parsedValue = stringValue === '' ? Number.NaN : Number(stringValue);

    if (value !== null && value !== undefined && Number.isFinite(parsedValue)) {
      this._terminatingConditionValueString = stringValue.slice(
        0,
        MAX_TERMINATING_CONDITION_INPUT_LENGTH,
      );
      this.decimalTCValue = MathUtils.getDecimalPlaces(
        this._terminatingConditionValueString,
      );
      this._terminatingConditionValue = parsedValue;
      return;
    }

    const errorMessage = `Bad value for terminating condition value: ${String(
      value,
    )}`;
    this._errorList.push(errorMessage);
    throw new Error(errorMessage);
  }

  constructor() {
    this.roundingRules = MathUtils.getDecimalPlaces(
      this._terminatingConditionValueString,
    );
  }

  protected _coefficients: number[] = [];
  protected polynomialFunction: (xValue: number) => number =
    MathUtils.polynomialFuncFactory(this._coefficients);

  get coefficients() {
    return this._coefficients;
  }

  set coefficients(values: string | number[]) {
    const parsedCoefficients = Array.isArray(values)
      ? values
          .filter((value) => Number.isFinite(value))
          .slice(0, MathUtils.MAX_COEFFICIENTS)
      : MathUtils.coefficientsFactory(String(values));

    this._coefficients = parsedCoefficients.reverse();
    this.polynomialFunction = MathUtils.polynomialFuncFactory(
      this._coefficients,
    );
  }

  get errorList() {
    return this._errorList;
  }

  private limitCounter = 0;
  _limit = DEFAULT_ITERATION_LIMIT;

  set limit(value: string | number) {
    const parsedValue =
      typeof value === 'number'
        ? Math.trunc(value)
        : parseInt(String(value ?? ''), 10);

    const normalizedLimit = Number.isFinite(parsedValue)
      ? Math.min(MAX_ITERATIONS, Math.max(1, parsedValue))
      : DEFAULT_ITERATION_LIMIT + 1;

    this._limit = normalizedLimit - 1;
  }

  get limit() {
    return this._limit.toString();
  }

  protected formula: () => number = () => 0;

  protected minSubtractor = 0;
  protected maxSubtractor = 0;

  protected smallestNumber = 0;
  protected largestNumber = 0;

  private track: IterationTrack = 'center';
  private changeTracker: (resObj: IterationResult) => IterationTrack = (
    resObj,
  ) => {
    if (resObj.f_derivedNumber > 0) {
      this.track = 'right';
    } else if (resObj.f_derivedNumber < 0) {
      this.track = 'left';
    } else {
      this.track = 'center';
    }
    return this.track;
  };

  protected rule: (resObj: IterationResult) => void = (resObj) => {
    this.maxSubtractor = this.largestNumber;
    this.minSubtractor = this.smallestNumber;

    if (resObj.f_derivedNumber > 0) {
      this.maxSubtractor = this.largestNumber;
      this.largestNumber = resObj.derivedNumber;
    } else if (resObj.f_derivedNumber < 0) {
      this.minSubtractor = this.smallestNumber;
      this.smallestNumber = resObj.derivedNumber;
    } else {
      throw new Error('ROOT NUMBER FOUND!');
    }
  };

  errorValuesGenerator = (derivedNumber: number): AbsoluteErrors => {
    return {
      largest: Math.abs(derivedNumber - this.maxSubtractor),
      smallest: Math.abs(derivedNumber - this.minSubtractor),
      fromZero: Math.abs(0 - this.polynomialFunction(derivedNumber)),
    };
  };

  errorValues: AbsoluteErrors = this.errorValuesGenerator(9999);

  protected _iterations: IterationObject[] = [];

  get iterations() {
    return this._iterations;
  }

  get settings(): MethodSettings {
    return {
      ...this._roundingRules,
      terminatingCondition: this._terminatingCondition,
      terminatingConditionValue: this._terminatingConditionValue,
      decimalNumbers: this.decimalTCValue,
    };
  }

  set settings(_: MethodSettings) {
    return;
  }

  initialErrorChecker = (
    smallN: number | string | null | undefined,
    largeN: number | string | null | undefined,
  ) => {
    const errorList = this._errorList;
    const parsedSmallNumber = parseFloat(String(smallN));
    const parsedLargeNumber = parseFloat(String(largeN));

    if (!this.formula) {
      errorList.push(`Formula missing :: ${this.formula}`);
    }

    if (!this._coefficients.length) {
      errorList.push(
        'Enter at least one polynomial coefficient before running the method.',
      );
    }

    if (
      smallN === null ||
      smallN === undefined ||
      !Number.isFinite(parsedSmallNumber)
    ) {
      errorList.push('The first endpoint x0 must be a finite number.');
    }
    if (
      largeN === null ||
      largeN === undefined ||
      !Number.isFinite(parsedLargeNumber)
    ) {
      errorList.push('The second endpoint x1 must be a finite number.');
    }

    if (parsedLargeNumber === parsedSmallNumber) {
      errorList.push(
        'The endpoints x0 and x1 must be different so there is an interval or two distinct seeds.',
      );
    }

    if (
      this.requiresSignChange &&
      Number.isFinite(parsedSmallNumber) &&
      Number.isFinite(parsedLargeNumber) &&
      parsedLargeNumber !== parsedSmallNumber &&
      this._coefficients.length > 0
    ) {
      const fSmall = this.polynomialFunction(parsedSmallNumber);
      const fLarge = this.polynomialFunction(parsedLargeNumber);

      if (!Number.isFinite(fSmall) || !Number.isFinite(fLarge)) {
        errorList.push(
          'The polynomial produced a non-finite value at an endpoint. Check the coefficients and endpoints.',
        );
      } else if (fSmall !== 0 && fLarge !== 0 && fSmall > 0 === fLarge > 0) {
        errorList.push(
          `The endpoints do not bracket a root: f(${smallN}) and f(${largeN}) have the same sign. Choose endpoints where the polynomial changes sign, or an endpoint that is a root.`,
        );
      }
    }

    if (errorList.length) {
      throw new Error('Initial checking failure');
    }
  };

  process = (
    smallestNumber: number | string,
    largestNumber: number | string,
  ): void => {
    this._errorList = [];
    this.limitCounter = 0;
    this.initialErrorChecker(smallestNumber, largestNumber);

    this._iterations = [];
    this.track = 'center';

    this.smallestNumber = parseFloat(String(smallestNumber));
    this.largestNumber = parseFloat(String(largestNumber));

    this.errorValues = this.errorValuesGenerator(9999);

    const testLMR = () =>
      !this.terminatingOperation(
        MathUtils.round(this.errorValues.largest, this.decimalTCValue),
        this._terminatingConditionValue,
      ) &&
      !this.terminatingOperation(
        MathUtils.round(this.errorValues.smallest, this.decimalTCValue),
        this._terminatingConditionValue,
      ) &&
      this.errorValues.fromZero !== 0;

    while (testLMR() && this.limitCounter <= this._limit) {
      const derivedNumber = MathUtils.round(
        this.formula(),
        this._roundingRules.derivedNumber,
      );

      if (!Number.isFinite(derivedNumber)) {
        this._iterations.push({
          iterationNumber: this._iterations.length + 1,
          error: ERROR_CONSTANTS.NONFINITE,
        });
        break;
      }

      const roundedSmallestNumber = MathUtils.round(
        this.smallestNumber,
        this._roundingRules.smallestNumber,
      );
      const roundedLargestNumber = MathUtils.round(
        this.largestNumber,
        this._roundingRules.largestNumber,
      );

      const resObj: IterationValue = {
        track: this.track,
        errorValues: this.errorValues,
        iterationNumber: this._iterations.length + 1,
        derivedNumber,
        smallestNumber: roundedSmallestNumber,
        largestNumber: roundedLargestNumber,
        f_derivedNumber: this.polynomialFunction(derivedNumber),
        f_smallestNumber: this.polynomialFunction(roundedSmallestNumber),
        f_largestNumber: this.polynomialFunction(roundedLargestNumber),
      };

      this.rule(resObj);
      this.changeTracker(resObj);

      const lastErrorValue: AbsoluteErrors = this.errorValues;
      this.errorValues = this.errorValuesGenerator(derivedNumber);
      resObj.errorValues = this.errorValues;

      if (!testLMR()) {
        if (resObj.f_derivedNumber > 1) {
          this._iterations.push({
            ...resObj,
            error: ERROR_CONSTANTS.FARFROMZERO,
          });
          break;
        } else if (lastErrorValue.fromZero < this.errorValues.fromZero) {
          this._iterations.push({
            ...resObj,
            error: ERROR_CONSTANTS.LASTVALUESMALLER,
          });
          break;
        }
      }

      this._iterations.push(resObj);

      this.limitCounter++;

      if (this.limitCounter > this._limit) {
        this._iterations.push({
          iterationNumber: this._iterations.length + 1,
          error: ERROR_CONSTANTS.LIMITREACHED,
        });
        break;
      }
    }
  };
}
