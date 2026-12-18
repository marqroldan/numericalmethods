import NumericalMethod from './NumericalMethod';
import type { IterationResult } from './NumericalMethod';

export default class Secant extends NumericalMethod {
  protected requiresSignChange = false;

  constructor() {
    super();
    this.rule = (resObj: IterationResult) => {
      this.maxSubtractor = this.largestNumber;
      this.minSubtractor = this.smallestNumber;

      this.smallestNumber = this.largestNumber;
      this.largestNumber = resObj.derivedNumber;
    };
    this.formula = () => {
      return (
        this.largestNumber -
        this.polynomialFunction(this.largestNumber) *
          ((this.largestNumber - this.smallestNumber) /
            (this.polynomialFunction(this.largestNumber) -
              this.polynomialFunction(this.smallestNumber)))
      );
    };
  }
}
