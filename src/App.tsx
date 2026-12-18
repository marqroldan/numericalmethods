import '@Styles/main.scss';

import React from 'react';

import NumericalMethods from '@Methods';
import type { NumericalMethod, NumericalMethodTypes } from '@Methods';

import Header from '@Components/Header';
import Main from '@Components/Main';
import Sidebar from '@Components/Sidebar';
import FieldGroup from '@Components/FieldGroup';
import Field from '@Components/Field';
import Input from '@Components/Input';
import ButtonDropdown from '@Components/ButtonDropdown';
import PolynomialText from '@Components/PolynomialText';
import IterationTable from '@Components/IterationTable';
import PossibleRoots from '@Components/PossibleRoots';
import TabulatedValues from '@Components/TabulatedValues';
import Workbench from '@Components/Workbench';

import Options from '@Components/Options';
import {
  mathOperators,
  mathOperatorsArr,
  getDecimalPlaces,
  MAX_DECIMAL_PLACES,
} from '@Utils/math';

const MethodsList = Object.keys(NumericalMethods);

interface State {
  [key: string]: any;
  workspace: 'root' | 'lab';
  method: string;
  coefficients: string;
  smallestNumber: string;
  largestNumber: string;
  rr_smallestNumber: string;
  rr_largestNumber: string;
  rr_derivedNumber: string;
  rr_fx0: string;
  rr_fx1: string;
  rr_fx2: string;
  iterationLimit: string;
  terminatingOperation: keyof typeof mathOperators;
  terminatingConditionValue: string;
  iterations: NumericalMethodTypes.IterationObject[];
  settings: NumericalMethodTypes.MethodSettings;
}

export default class App extends React.PureComponent<{}, State> {
  formRef = React.createRef<HTMLFormElement>();

  state: State = {
    workspace: 'root',
    coefficients: '1 -4 1 -10',
    method: '',
    smallestNumber: '4',
    largestNumber: '5',
    rr_smallestNumber: '4',
    rr_largestNumber: '4',
    rr_derivedNumber: '4',
    rr_fx0: '5',
    rr_fx1: '5',
    rr_fx2: '5',
    iterationLimit: '100',
    terminatingOperation: 'lte',
    terminatingConditionValue: '0.00001',
    iterations: [],
    settings: {} as State['settings'],
  };

  valueChange = (target: string) => (value: string) => {
    this.setState((state) => ({
      ...state,
      [target]: value,
    }));
  };

  formSubmit = () => {
    if (
      !Object.prototype.hasOwnProperty.call(NumericalMethods, this.state.method)
    ) {
      return;
    }

    const Method = NumericalMethods[this.state.method];

    if (typeof Method !== 'function') {
      return;
    }

    try {
      const method: NumericalMethod = new Method();

      method.coefficients = this.state.coefficients;
      method.terminatingCondition = this.state.terminatingOperation;
      method.terminatingConditionValue = this.state.terminatingConditionValue;
      method.limit = this.state.iterationLimit;

      method.roundingRules = {
        smallestNumber: this.state.rr_smallestNumber,
        largestNumber: this.state.rr_largestNumber,
        derivedNumber: this.state.rr_derivedNumber,
        f_smallestNumber: this.state.rr_fx0,
        f_largestNumber: this.state.rr_fx1,
        f_derivedNumber: this.state.rr_fx2,
      };
      method.process(this.state.smallestNumber, this.state.largestNumber);

      this.setState({
        iterations: method.iterations,
        settings: method.settings,
      });
    } catch (error) {
      console.error('Unable to compute the selected numerical method', error);
      this.setState({
        iterations: [],
        settings: {} as State['settings'],
      });
    }
  };

  updateRoundingRules = () => {
    const decimalPlaces = getDecimalPlaces(
      this.state.terminatingConditionValue,
    );

    const inputPlaces = decimalPlaces.toString();
    const resultPlaces = Math.min(
      MAX_DECIMAL_PLACES,
      decimalPlaces + 1,
    ).toString();

    this.setState({
      rr_smallestNumber: inputPlaces,
      rr_largestNumber: inputPlaces,
      rr_derivedNumber: inputPlaces,
      rr_fx0: resultPlaces,
      rr_fx1: resultPlaces,
      rr_fx2: resultPlaces,
    });
  };

  componentDidMount() {
    this.updateRoundingRules();
  }

  componentDidUpdate(_: Readonly<{}>, prevState: Readonly<State>) {
    if (
      this.state.terminatingConditionValue !==
      prevState.terminatingConditionValue
    ) {
      this.updateRoundingRules();
    }
  }

  handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    this.formSubmit();
  };

  submitForm = () => {
    const form = this.formRef.current;

    if (form && !form.reportValidity()) {
      return;
    }

    this.formSubmit();
  };

  render() {
    const workspaceNav = (
      <nav className="workspaceNav" aria-label="Method workspaces">
        <button
          type="button"
          className={
            this.state.workspace === 'root'
              ? 'workspaceNav__tab workspaceNav__tab--active'
              : 'workspaceNav__tab'
          }
          aria-pressed={this.state.workspace === 'root'}
          onClick={() => this.setState({ workspace: 'root' })}
        >
          Polynomial Root Finder
        </button>
        <button
          type="button"
          className={
            this.state.workspace === 'lab'
              ? 'workspaceNav__tab workspaceNav__tab--active'
              : 'workspaceNav__tab'
          }
          aria-pressed={this.state.workspace === 'lab'}
          onClick={() => this.setState({ workspace: 'lab' })}
        >
          Method Lab
        </button>
      </nav>
    );

    if (this.state.workspace === 'lab') {
      return (
        <div className="_container">
          {workspaceNav}
          <Workbench />
        </div>
      );
    }

    return (
      <div className="_container">
        {workspaceNav}
        <Header>
          <form
            ref={this.formRef}
            className={'form flexCenterBetween'}
            onSubmit={this.handleSubmit}
          >
            <div style={{ display: 'flex', flex: 1 }}>
              <FieldGroup>
                <Field label={'Coefficients'}>
                  <Input
                    value={this.state.coefficients}
                    onChangeValue={this.valueChange('coefficients')}
                  />
                </Field>
              </FieldGroup>

              <FieldGroup>
                <Field
                  label={
                    <>
                      Min (X<sub>0</sub>)
                    </>
                  }
                >
                  <Input
                    className={'small'}
                    value={this.state.smallestNumber}
                    onChangeValue={this.valueChange('smallestNumber')}
                  />
                </Field>
                <Field
                  label={
                    <>
                      Max (X<sub>1</sub>)
                    </>
                  }
                >
                  <Input
                    className={'small'}
                    value={this.state.largestNumber}
                    onChangeValue={this.valueChange('largestNumber')}
                  />
                </Field>
              </FieldGroup>

              <FieldGroup>
                <Field label={'Terminating Conditions'}>
                  <Options
                    options={mathOperatorsArr}
                    value={this.state.terminatingOperation}
                    onChangeValue={(value) =>
                      this.valueChange('terminatingOperation')(String(value))
                    }
                  />
                  <Input
                    value={this.state.terminatingConditionValue}
                    onChangeValue={this.valueChange(
                      'terminatingConditionValue',
                    )}
                    className={'options-left medium'}
                  />
                </Field>
              </FieldGroup>

              <FieldGroup label={'Rounding rules (x0-x2-x1)'}>
                <Field>
                  <Input
                    value={this.state.rr_smallestNumber}
                    onChangeValue={this.valueChange('rr_smallestNumber')}
                    className={'small center'}
                    sublabel={
                      <>
                        X<sub>0</sub>
                      </>
                    }
                  />
                </Field>
                <Field>
                  <Input
                    value={this.state.rr_derivedNumber}
                    onChangeValue={this.valueChange('rr_derivedNumber')}
                    className={'small center'}
                    sublabel={
                      <>
                        X<sub>2</sub>
                      </>
                    }
                  />
                </Field>
                <Field>
                  <Input
                    value={this.state.rr_largestNumber}
                    onChangeValue={this.valueChange('rr_largestNumber')}
                    className={'small center'}
                    sublabel={
                      <>
                        X<sub>1</sub>
                      </>
                    }
                  />
                </Field>
                <Field>
                  <Input
                    value={this.state.rr_fx0}
                    onChangeValue={this.valueChange('rr_fx0')}
                    className={'small center'}
                    sublabel={
                      <>
                        f(X<sub>0</sub>)
                      </>
                    }
                  />
                </Field>
                <Field>
                  <Input
                    value={this.state.rr_fx2}
                    onChangeValue={this.valueChange('rr_fx2')}
                    className={'small center'}
                    sublabel={
                      <>
                        f(X<sub>2</sub>)
                      </>
                    }
                  />
                </Field>
                <Field>
                  <Input
                    value={this.state.rr_fx1}
                    onChangeValue={this.valueChange('rr_fx1')}
                    className={'small center'}
                    sublabel={
                      <>
                        f(X<sub>1</sub>)
                      </>
                    }
                  />
                </Field>
              </FieldGroup>
            </div>
            <div>
              <ButtonDropdown
                value={this.state.method}
                onClick={this.submitForm}
                onChangeValue={(value) =>
                  this.valueChange('method')(String(value))
                }
                options={MethodsList}
              />
            </div>
          </form>
        </Header>
        <Main>
          <Sidebar>
            <FieldGroup>
              <Field label={'Iteration Limit'}>
                <Input
                  value={this.state.iterationLimit}
                  onChangeValue={this.valueChange('iterationLimit')}
                />
              </Field>
            </FieldGroup>
            <br />
            <PolynomialText value={this.state.coefficients} />
            <PossibleRoots coefficients={this.state.coefficients} />
            <TabulatedValues coefficients={this.state.coefficients} />
          </Sidebar>
          <IterationTable
            data={this.state.iterations}
            settings={this.state.settings}
          />
        </Main>
      </div>
    );
  }
}
