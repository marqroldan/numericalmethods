import './styles.scss';
import React from 'react';
import * as MathUtils from '@Utils/math';
import type { IterationObject, MethodSettings } from '@Methods/NumericalMethod';
import { ERROR_CONSTANTS, ERROR_MESSAGES } from '@Methods/constants';
import Text from '@Components/Text';

interface Props {
  [key: string]: any;
  settings: MethodSettings;
  error?: keyof typeof ERROR_CONSTANTS;
}

const INVALID_VALUES = [undefined, null];

const rowArrangement = [
  'iterationNumber',
  'smallestNumber',
  'derivedNumber',
  'largestNumber',
  'f_smallestNumber',
  'f_derivedNumber',
  'f_largestNumber',
];

const errorVMap: Record<string, string> = {
  largestNumber: 'largest',
  smallestNumber: 'smallest',
};

const trackVMap: Record<string, string> = {
  right: 'largestNumber',
  left: 'smallestNumber',
  center: 'derivedNumber',
};

const getTerminatingOperator = (settings: MethodSettings) => {
  const condition = settings?.terminatingCondition;
  const operator =
    condition &&
    Object.prototype.hasOwnProperty.call(MathUtils.mathOperators, condition)
      ? MathUtils.mathOperators[condition]
      : undefined;

  return operator ?? MathUtils.mathOperators.lte;
};

const getSetting = (settings: MethodSettings, key: string) => {
  return settings?.[key] ?? 0;
};

const derivedHandler = (key: string, data: Props, settings: MethodSettings) => {
  const roundedValue = MathUtils.round(
    data.f_derivedNumber,
    getSetting(settings, 'f_derivedNumber'),
  );
  const satisfied = Math.abs(roundedValue) === 0;

  const style = !satisfied
    ? ['label', 'error', 'opacity07', 'status']
    : ['label', 'success', 'status'];

  return (
    <>
      {MathUtils.safeToFixed(data[key], getSetting(settings, key))}
      <Text className={style.join(' ')}>
        {satisfied ? 'This is a root' : ''}
      </Text>
    </>
  );
};

const SLHandler = (key: string, data: Props, settings: MethodSettings) => {
  const errorValues = data.errorValues ?? {
    largest: 0,
    smallest: 0,
    fromZero: 0,
  };
  const onSameTrack = trackVMap[data.track] === key;
  const errorKey = errorVMap[key];
  const rawErrorValue = errorKey ? errorValues[errorKey] : 0;

  const roundedValue = MathUtils.round(rawErrorValue, settings?.decimalNumbers);

  const satisfied = getTerminatingOperator(settings)(
    roundedValue,
    settings?.terminatingConditionValue,
  );

  const style = !satisfied
    ? ['label', 'status']
    : ['label', 'success', 'status'];

  return (
    <>
      <Text className={onSameTrack ? 'onSameTrack' : ''}>
        {MathUtils.safeToFixed(data[key], getSetting(settings, key))}
      </Text>
      <Text className={style.join(' ')}>(eA: {roundedValue})</Text>
    </>
  );
};

const fDerivedHandler = (
  key: string,
  data: Props,
  settings: MethodSettings,
) => {
  const roundedValue = MathUtils.round(data[key], getSetting(settings, key));
  const satisfied = Math.abs(roundedValue) === 0;

  const style = !satisfied
    ? ['label', 'error', 'opacity07', 'status']
    : ['label', 'success', 'status'];

  return (
    <>
      {MathUtils.safeToFixed(roundedValue, getSetting(settings, key))}
      <Text className={style.join(' ')}>{satisfied ? 'Satisfied' : ''}</Text>
    </>
  );
};

const typeHandlers: Record<
  string,
  (key: string, data: Props, settings: MethodSettings) => React.ReactNode
> = {
  f_derivedNumber: fDerivedHandler,
  derivedNumber: derivedHandler,
  smallestNumber: SLHandler,
  largestNumber: SLHandler,
  errorValues: (key: string, data: Props, settings: MethodSettings) => {
    const errorValues = data[key] ?? {
      largest: 0,
      smallest: 0,
      fromZero: 0,
    };

    const roundedLargest = MathUtils.round(
      errorValues.largest,
      settings?.decimalNumbers,
    );
    const roundedSmallest = MathUtils.round(
      errorValues.smallest,
      settings?.decimalNumbers,
    );

    const operator = getTerminatingOperator(settings);

    return (
      <>
        Smallest ({roundedSmallest}):{' '}
        {operator(roundedSmallest, settings?.terminatingConditionValue)
          ? 'YES'
          : 'No'}
        <br />
        Largest ({roundedLargest}):{' '}
        {operator(roundedLargest, settings?.terminatingConditionValue)
          ? 'YES'
          : 'No'}
      </>
    );
  },
};

export default class IterationRow extends React.PureComponent<
  Props & IterationObject
> {
  render() {
    const settings = this.props.settings ?? ({} as MethodSettings);
    const containerStyle = [
      'IterationRowContainer',
      ...(this.props.error ? ['IterationRowContainer--error'] : []),
    ].join(' ');

    const errorMessage =
      this.props.error &&
      Object.prototype.hasOwnProperty.call(ERROR_MESSAGES, this.props.error)
        ? ERROR_MESSAGES[this.props.error]
        : this.props.error;

    return (
      <div className={containerStyle}>
        <div className={'IterationRow'}>
          {rowArrangement.map((key, index) => (
            <div className={'IterationRow__col'} key={`${index}_`}>
              {!INVALID_VALUES.includes(this.props[key])
                ? typeHandlers[key]
                  ? typeHandlers[key](key, this.props, settings)
                  : getSetting(settings, key)
                    ? MathUtils.safeToFixed(
                        this.props[key],
                        getSetting(settings, key),
                      )
                    : typeof this.props[key] === 'object'
                      ? JSON.stringify(this.props[key])
                      : this.props[key]
                : 'Unknown'}
            </div>
          ))}
        </div>
        {this.props.error ? (
          <div className={'IterationRowErrorText'}>
            {typeof errorMessage === 'string'
              ? errorMessage
              : String(errorMessage)}
          </div>
        ) : null}
      </div>
    );
  }
}
