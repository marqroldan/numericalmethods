import { useState } from 'react';
import type { FormEvent } from 'react';

import type { NumericalResult } from '@Numerical';

import {
  FAMILIES,
  getFamily,
  getInitialValues,
  getMethodsForFamily,
} from './catalog';
import type { MethodDefinition } from './types';
import './styles.scss';

const firstMethodForFamily = (familyId: string): MethodDefinition => {
  const methods = getMethodsForFamily(familyId);
  return methods[0];
};

export default function Workbench() {
  const initialMethod = firstMethodForFamily('root');
  const [familyId, setFamilyId] = useState('root');
  const [methodId, setMethodId] = useState(initialMethod.id);
  const [values, setValues] = useState<Record<string, string>>(() =>
    getInitialValues(initialMethod),
  );
  const [result, setResult] = useState<NumericalResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const family = getFamily(familyId);
  const familyMethods = getMethodsForFamily(familyId);
  const method =
    familyMethods.find((candidate) => candidate.id === methodId) ??
    familyMethods[0];

  const chooseFamily = (nextFamilyId: string) => {
    const nextMethod = firstMethodForFamily(nextFamilyId);
    setFamilyId(nextFamilyId);
    setMethodId(nextMethod.id);
    setValues(getInitialValues(nextMethod));
    setResult(null);
    setError(null);
  };

  const chooseMethod = (nextMethod: MethodDefinition) => {
    setMethodId(nextMethod.id);
    setValues(getInitialValues(nextMethod));
    setResult(null);
    setError(null);
  };

  const updateValue = (name: string, value: string) => {
    setValues((previous) => ({ ...previous, [name]: value }));
    setResult(null);
    setError(null);
  };

  const resetValues = () => {
    setValues(getInitialValues(method));
    setResult(null);
    setError(null);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    try {
      const nextResult = method.run(values);
      setResult(nextResult);
      setError(null);
    } catch (caught) {
      setResult(null);
      setError(caught instanceof Error ? caught.message : String(caught));
    }
  };

  return (
    <div className="Workbench">
      <div className="Workbench__top">
        <div>
          <h1 className="Workbench__title">Method Lab</h1>
          <p className="Workbench__subtitle">
            Additional root-finders, integration, differentiation,
            interpolation, regression, linear systems, and ODE methods.
          </p>
        </div>
        <details className="Workbench__syntax">
          <summary>Expression syntax &amp; supported functions</summary>
          <p>
            Operators: + - * / ^ and parentheses. Implicit products such as 2x,
            3sin(x), and (x+1)(x-1) work. Constants: pi, e, tau. Functions: sin,
            cos, tan, sec, csc, cot, asin/arcsin, acos/arccos, atan/arctan,
            sinh, cosh, tanh, exp, ln/log, log10, log2, sqrt, cbrt, abs, sign,
            floor, ceil, round, pow, atan2, hypot, min, max. Angles are radians.
            ODE expressions use x and y; second-order BVP expressions use x, y,
            and yp for y&apos;.
          </p>
        </details>
      </div>

      <div className="Workbench__families" aria-label="Method families">
        {FAMILIES.map((candidate) => (
          <button
            key={candidate.id}
            type="button"
            className={
              candidate.id === familyId
                ? 'Workbench__familyTab Workbench__familyTab--active'
                : 'Workbench__familyTab'
            }
            aria-pressed={candidate.id === familyId}
            onClick={() => chooseFamily(candidate.id)}
          >
            {candidate.label}
          </button>
        ))}
      </div>

      <div className="Workbench__body">
        <aside className="Workbench__sidebar">
          <p className="Workbench__blurb">{family.blurb}</p>
          <div className="Workbench__methods" aria-label="Methods">
            {familyMethods.map((candidate) => (
              <button
                key={candidate.id}
                type="button"
                className={
                  candidate.id === method.id
                    ? 'Workbench__methodButton Workbench__methodButton--active'
                    : 'Workbench__methodButton'
                }
                aria-pressed={candidate.id === method.id}
                onClick={() => chooseMethod(candidate)}
              >
                {candidate.label}
              </button>
            ))}
          </div>
        </aside>

        <section className="Workbench__panel">
          <h2 className="Workbench__methodTitle">{method.label}</h2>
          <p className="Workbench__description">{method.description}</p>

          <form className="Workbench__form" onSubmit={handleSubmit}>
            <div className="Workbench__fields">
              {method.fields.map((field) => {
                const inputId = `workbench-${method.id}-${field.name}`;
                const wide = field.wide || field.multiline;

                return (
                  <div
                    className={
                      wide
                        ? 'Workbench__field Workbench__field--wide'
                        : 'Workbench__field'
                    }
                    key={field.name}
                  >
                    <label className="Workbench__label" htmlFor={inputId}>
                      {field.label}
                    </label>
                    {field.multiline ? (
                      <textarea
                        id={inputId}
                        className="Workbench__input Workbench__input--area"
                        value={values[field.name] ?? ''}
                        placeholder={field.placeholder}
                        rows={field.rows ?? 4}
                        spellCheck={false}
                        onChange={(event) =>
                          updateValue(field.name, event.target.value)
                        }
                      />
                    ) : (
                      <input
                        id={inputId}
                        className="Workbench__input"
                        type="text"
                        value={values[field.name] ?? ''}
                        placeholder={field.placeholder}
                        autoComplete="off"
                        spellCheck={false}
                        onChange={(event) =>
                          updateValue(field.name, event.target.value)
                        }
                      />
                    )}
                    {field.helper ? (
                      <span className="Workbench__helper">{field.helper}</span>
                    ) : null}
                  </div>
                );
              })}
            </div>

            <div className="Workbench__actions">
              <button className="Workbench__run" type="submit">
                Compute
              </button>
              <button
                className="Workbench__secondary"
                type="button"
                onClick={resetValues}
              >
                Reset defaults
              </button>
            </div>
          </form>

          {error ? (
            <div className="Workbench__error" role="alert">
              {error}
            </div>
          ) : null}

          {result ? (
            <div className="Workbench__result" aria-live="polite">
              <div className="Workbench__summary">
                {result.summary.map((item, index) => (
                  <div
                    className="Workbench__summaryCard"
                    key={`${item.label}-${index}`}
                  >
                    <span className="Workbench__summaryLabel">
                      {item.label}
                    </span>
                    <strong className="Workbench__summaryValue">
                      {item.value}
                    </strong>
                  </div>
                ))}
              </div>

              {result.notes && result.notes.length ? (
                <ul className="Workbench__notes">
                  {result.notes.map((note, index) => (
                    <li key={`${index}-${note}`}>{note}</li>
                  ))}
                </ul>
              ) : null}

              {result.tables?.map((table, tableIndex) => (
                <div
                  className="Workbench__tableBlock"
                  key={`${table.title ?? 'table'}-${tableIndex}`}
                >
                  {table.title ? (
                    <h3 className="Workbench__tableTitle">{table.title}</h3>
                  ) : null}
                  <div className="Workbench__tableScroll">
                    <table className="Workbench__table">
                      <thead>
                        <tr>
                          {table.columns.map((column, columnIndex) => (
                            <th key={`${column}-${columnIndex}`}>{column}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {table.rows.map((row, rowIndex) => (
                          <tr key={rowIndex}>
                            {row.map((cell, cellIndex) => (
                              <td key={cellIndex}>{cell}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="Workbench__empty">
              Fill in the inputs and press <strong>Compute</strong> to see
              summaries and iteration tables here.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
