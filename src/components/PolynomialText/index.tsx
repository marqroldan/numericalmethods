import './styles.scss';
import React from 'react';
import { coefficientsFactory } from '@Utils/math';
import Text from '@Components/Text';

interface Props {
  value: string;
}

interface State {
  polynomialString: React.ReactNode[];
}

export default class PolynomialText extends React.PureComponent<Props, State> {
  state: State = {
    polynomialString: [],
  };

  updateText = () => {
    const coefficients = coefficientsFactory(String(this.props.value ?? ''));

    const polynomialString = coefficients.reduce<React.ReactNode[]>(
      (acc: React.ReactNode[], coeff: number, index: number) => {
        if (coeff === 0) {
          return acc;
        }

        const sign = coeff < 0 ? '-' : index === 0 ? '' : '+';
        const numText =
          coeff === 1
            ? index === coefficients.length - 1
              ? `${sign}${coeff}`
              : `${sign}`
            : `${sign}${Math.abs(coeff)}`;

        const expText = coefficients.length - (index + 1);
        const term = (
          <React.Fragment key={`${index}_`}>
            {numText}
            {expText > 0 ? (
              <>
                {'x'}
                <sup>{expText > 1 ? expText : ''}</sup>
              </>
            ) : null}
          </React.Fragment>
        );

        return acc.concat(term);
      },
      [],
    );

    this.setState({
      polynomialString,
    });
  };

  componentDidMount() {
    this.updateText();
  }

  componentDidUpdate(prevProps: Props) {
    if (this.props.value !== prevProps.value) {
      this.updateText();
    }
  }

  render() {
    return (
      <div className={'PolynomialText'}>
        <Text className={'heading3'}>Polynomial Text</Text>
        <div className={'PolynomialText__value'}>
          {this.state.polynomialString}
        </div>
      </div>
    );
  }
}
