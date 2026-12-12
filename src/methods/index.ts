import NumericalMethod, * as NumericalMethodTypes from './NumericalMethod';
import Bisection from './bisection';
import Secant from './secant';
import RegulaFalsi from './regulafalsi';

export type NumericalMethodConstructor = new () => NumericalMethod;

const NumericalMethods: Record<string, NumericalMethodConstructor> = {
  Bisection,
  Secant,
  RegulaFalsi,
};

export { NumericalMethod, NumericalMethodTypes };

export default NumericalMethods;
