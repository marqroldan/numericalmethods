import './styles.scss';
import React from 'react';
import Field from '@Components/Field';
import Input from '@Components/Input';
import Text from '@Components/Text';
import { polynomialFuncFactory, coefficientsFactory } from '@Utils/math';

interface XYValue {
  [key: string]: number;
}

interface Pair {
  x1: number;
  x2: number;
  y1: number;
  y2: number;
}

interface Props {
  coefficients: string;
}

interface State {
  [key: string]: any;
  minValue: string | number;
  maxValue: string | number;
  values: Map<string, XYValue>;
  possiblePair: Map<string, Pair[]>;
  indexes: number[];
}

const MAX_TABULATED_ABSOLUTE_VALUE = 1000;
const MAX_CACHED_COEFFICIENTS = 10;
const GENERATOR_DEBOUNCE_MS = 1000;

function getCached<T>(cache: Map<string, T>, key: string): T | undefined {
  return cache.get(key);
}

function cacheValue<T>(
  cache: Map<string, T>,
  key: string,
  value: T,
): Map<string, T> {
  const nextCache = new Map(cache);

  // Refresh the key's write position so the oldest written entry is evicted.
  nextCache.delete(key);
  nextCache.set(key, value);

  if (nextCache.size > MAX_CACHED_COEFFICIENTS) {
    const oldestKey = nextCache.keys().next().value;

    if (oldestKey !== undefined) {
      nextCache.delete(oldestKey);
    }
  }

  return nextCache;
}

export default class TabulatedValues extends React.PureComponent<Props, State> {
  state: State = {
    minValue: '0',
    maxValue: '0',
    values: new Map(),
    possiblePair: new Map(),
    indexes: [],
  };

  generatorTimeout: ReturnType<typeof setTimeout> | undefined;

  componentWillUnmount() {
    if (this.generatorTimeout !== undefined) {
      clearTimeout(this.generatorTimeout);
    }
  }

  generateValues = () => {
    const cacheKey = String(this.props.coefficients ?? '');
    const pastData = getCached(this.state.values, cacheKey) ?? {};
    const coefficients = coefficientsFactory(cacheKey);
    const polyFunc = polynomialFuncFactory(coefficients.reverse());

    const parsedMinValue = parseFloat(String(this.state.minValue));
    const parsedMaxValue = parseFloat(String(this.state.maxValue));

    if (!Number.isFinite(parsedMinValue) || !Number.isFinite(parsedMaxValue)) {
      this.setState({
        minValue: 0,
        maxValue: 0,
      });
      return;
    }

    const minValue = Math.max(
      -MAX_TABULATED_ABSOLUTE_VALUE,
      Math.min(
        MAX_TABULATED_ABSOLUTE_VALUE,
        Math.min(parsedMinValue, parsedMaxValue),
      ),
    );
    const maxValue = Math.max(
      -MAX_TABULATED_ABSOLUTE_VALUE,
      Math.min(
        MAX_TABULATED_ABSOLUTE_VALUE,
        Math.max(parsedMinValue, parsedMaxValue),
      ),
    );

    const tabulatedValues: XYValue = {};
    const possiblePair: Pair[] = [];
    const indexes: number[] = [];

    for (let i = minValue; i <= maxValue; i += 1) {
      const cachedValue = pastData[i];
      const yValue = cachedValue !== undefined ? cachedValue : polyFunc(i);
      const previousIsPositive =
        tabulatedValues[i - 1] != null && tabulatedValues[i - 1] > 0;
      const currentIsPositive = yValue > 0;

      if (
        tabulatedValues[i - 1] != null &&
        previousIsPositive !== currentIsPositive
      ) {
        possiblePair.push({
          x1: i - 1,
          y1: tabulatedValues[i - 1],
          x2: i,
          y2: yValue,
        });
      }

      indexes.push(i);
      tabulatedValues[i] = yValue;
    }

    this.setState((state) => ({
      minValue,
      maxValue,
      values: cacheValue(state.values, cacheKey, tabulatedValues),
      possiblePair: cacheValue(state.possiblePair, cacheKey, possiblePair),
      indexes,
    }));
  };

  valueChange = (target: string) => (value: string) => {
    this.setState(
      (state) => ({
        ...state,
        [target]: value,
      }),
      () => {
        if (this.generatorTimeout !== undefined) {
          clearTimeout(this.generatorTimeout);
        }
        this.generatorTimeout = setTimeout(
          this.generateValues,
          GENERATOR_DEBOUNCE_MS,
        );
      },
    );
  };

  componentDidUpdate(prevProps: Readonly<Props>) {
    if (this.props.coefficients !== prevProps.coefficients) {
      if (this.generatorTimeout !== undefined) {
        clearTimeout(this.generatorTimeout);
      }
      this.generatorTimeout = setTimeout(
        this.generateValues,
        GENERATOR_DEBOUNCE_MS,
      );
    }
  }

  render() {
    const cacheKey = String(this.props.coefficients ?? '');
    const possiblePairs = getCached(this.state.possiblePair, cacheKey) ?? [];
    const tabulatedValues = getCached(this.state.values, cacheKey) ?? {};

    return (
      <div className={'TabulatedValues'}>
        <Text className={'heading3'}>Values Locator</Text>
        <div className={'TabulatedValuesRanges'}>
          <Field label={'Minimum'}>
            <Input
              value={this.state.minValue}
              onChangeValue={this.valueChange('minValue')}
              className={'small center'}
            />
          </Field>
          <Field label={'Maximum'}>
            <Input
              value={this.state.maxValue}
              onChangeValue={this.valueChange('maxValue')}
              className={'small center'}
            />
          </Field>
        </div>
        <br />
        <Text className={'heading3'}>Possible Pairs</Text>
        <div className={'TabulatedValues__rows'}>
          <div className={'TabulatedValues__table'}>
            <div
              className={
                'TabulatedValues__tableRow TabulatedValues__tableRow--header'
              }
            >
              <div className={'TabulatedValues__tableCol'}>X</div>
              <div className={'TabulatedValues__tableCol'}>f(X)</div>
            </div>
            {possiblePairs.map((item, index) => {
              return (
                <React.Fragment key={`${index}_`}>
                  <div className={'TabulatedValues__tableRow'}>
                    <div className={'TabulatedValues__tableCol'}>{item.x1}</div>
                    <div className={'TabulatedValues__tableCol'}>{item.y1}</div>
                  </div>

                  <div className={'TabulatedValues__tableRow'}>
                    <div className={'TabulatedValues__tableCol'}>{item.x2}</div>
                    <div className={'TabulatedValues__tableCol'}>{item.y2}</div>
                  </div>
                  {index !== possiblePairs.length - 1 ? <br /> : null}
                </React.Fragment>
              );
            })}
          </div>
        </div>
        <br />
        <Text className={'heading3'}>Tabulated Values</Text>
        <div className={'TabulatedValues__table'}>
          <div
            className={
              'TabulatedValues__tableRow TabulatedValues__tableRow--header'
            }
          >
            <div className={'TabulatedValues__tableCol'}>X</div>
            <div className={'TabulatedValues__tableCol'}>f(X)</div>
          </div>
          {this.state.indexes.map((item, index) => {
            return (
              <div className={'TabulatedValues__tableRow'} key={`${index}_`}>
                <div className={'TabulatedValues__tableCol'}>{item}</div>
                <div className={'TabulatedValues__tableCol'}>
                  {tabulatedValues[item]}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }
}
