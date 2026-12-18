import NumericalMethod from './NumericalMethod';
import type { IterationResult } from './NumericalMethod';

export default class Bisection extends NumericalMethod {
  constructor() {
    super();
    this.rule = (resObj: IterationResult) => {
      this.maxSubtractor = this.largestNumber;
      this.minSubtractor = this.smallestNumber;

      const fSmallestNumber = this.polynomialFunction(this.smallestNumber);
      const hasSameSignAsSmallest =
        fSmallestNumber * resObj.f_derivedNumber > 0;

      if (hasSameSignAsSmallest) {
        this.smallestNumber = resObj.derivedNumber;
      } else {
        this.largestNumber = resObj.derivedNumber;
      }
    };
    this.formula = () => {
      return (this.smallestNumber + this.largestNumber) / 2;
    };
  }
}
