import { useState } from 'react';
import type { FormEvent } from 'react';

import type { NumericalResult } from '@Numerical';

import { getInitialValues } from './catalog';
import ResultView, { EmptyResult, ErrorAlert } from './ResultView';
import type { MethodDefinition } from './types';

interface Props {
  method: MethodDefinition;
  actionLabel: string;
}

export default function ExpressionMethodWorkspace({
  method,
  actionLabel,
}: Props) {
  const [values, setValues] = useState<Record<string, string>>(() =>
    getInitialValues(method),
  );
  const [result, setResult] = useState<NumericalResult | null>(null);
  const [error, setError] = useState<string | null>(null);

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
    <>
      <form className="MethodForm" onSubmit={handleSubmit}>
        <div className="FieldGrid">
          {method.fields.map((field) => {
            const inputId = `method-${method.id}-${field.name}`;
            const helperId = `${inputId}-help`;
            const wide = field.wide || field.multiline;

            return (
              <div
                className={wide ? 'Field Field--wide' : 'Field'}
                key={field.name}
              >
                <label className="FieldLabel" htmlFor={inputId}>
                  {field.label}
                </label>
                {field.multiline ? (
                  <textarea
                    id={inputId}
                    className="TextInput TextInput--area"
                    value={values[field.name] ?? ''}
                    placeholder={field.placeholder}
                    rows={field.rows ?? 4}
                    spellCheck={false}
                    aria-describedby={field.helper ? helperId : undefined}
                    onChange={(event) =>
                      updateValue(field.name, event.target.value)
                    }
                  />
                ) : (
                  <input
                    id={inputId}
                    className="TextInput"
                    type="text"
                    value={values[field.name] ?? ''}
                    placeholder={field.placeholder}
                    autoComplete="off"
                    spellCheck={false}
                    aria-describedby={field.helper ? helperId : undefined}
                    onChange={(event) =>
                      updateValue(field.name, event.target.value)
                    }
                  />
                )}
                {field.helper ? (
                  <span className="FieldHelper" id={helperId}>
                    {field.helper}
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>

        <div className="FormActions">
          <button className="PrimaryButton" type="submit">
            {actionLabel}
          </button>
          <button
            className="SecondaryButton"
            type="button"
            onClick={resetValues}
          >
            Reset inputs
          </button>
        </div>
      </form>

      {error ? (
        <ErrorAlert message={error} />
      ) : result ? (
        <ResultView result={result} />
      ) : (
        <EmptyResult actionLabel={actionLabel} />
      )}
    </>
  );
}
