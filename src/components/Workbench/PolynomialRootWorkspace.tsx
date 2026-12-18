import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';

import type { NumericalResult } from '@Numerical';
import { formatNumber } from '@Numerical';
import { countPossibleRoots } from '@Utils/math';

import FormulaPreview from './FormulaPreview';
import ResultView, { EmptyResult, ErrorAlert } from './ResultView';
import { buildFormulaPreview } from './formulaBuilders';
import type { FormulaViewMode } from './formulaBuilders';
import {
  ROUNDING_FIELDS,
  createPolynomialFormValues,
  previewPolynomial,
  roundingFromTolerance,
  runPolynomialRoot,
  tabulatePolynomial,
} from './polynomialRoot';
import type { PolynomialMethodDefinition } from './polynomialRoot';

interface Props {
  method: PolynomialMethodDefinition;
  viewMode: FormulaViewMode;
  onViewModeChange: (mode: FormulaViewMode) => void;
}

const ACTION_LABEL = 'Find root';
const MAX_TABULATED_ROWS = 200;

export default function PolynomialRootWorkspace({
  method,
  viewMode,
  onViewModeChange,
}: Props) {
  const [values, setValues] = useState<Record<string, string>>(() =>
    createPolynomialFormValues(),
  );
  const [result, setResult] = useState<NumericalResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rangeMin, setRangeMin] = useState('0');
  const [rangeMax, setRangeMax] = useState('0');

  const preview = useMemo(
    () => previewPolynomial(values.coefficients ?? ''),
    [values.coefficients],
  );
  const possibleRoots = useMemo(
    () => (preview ? countPossibleRoots(preview.coefficientsDescending) : []),
    [preview],
  );
  const formulaPreview = useMemo(
    () => buildFormulaPreview(method.id, values),
    [method.id, values],
  );
  const tabulation = useMemo(
    () =>
      preview
        ? tabulatePolynomial(preview.coefficientsDescending, rangeMin, rangeMax)
        : null,
    [preview, rangeMin, rangeMax],
  );

  const updateValue = (name: string, value: string) => {
    setValues((previous) => {
      const next = { ...previous, [name]: value };

      if (name === 'tolerance') {
        const parsed = Number(value);
        if (value.trim() !== '' && Number.isFinite(parsed) && parsed > 0) {
          Object.assign(next, roundingFromTolerance(value));
        }
      }

      return next;
    });
    setResult(null);
    setError(null);
  };

  const resetValues = () => {
    setValues(createPolynomialFormValues());
    setResult(null);
    setError(null);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    try {
      const nextResult = runPolynomialRoot(method.id, values);
      setResult(nextResult);
      setError(null);
    } catch (caught) {
      setResult(null);
      setError(caught instanceof Error ? caught.message : String(caught));
    }
  };

  const roundingSummary = `x to ${values.roundingDerived || '—'} decimals · f(x) to ${values.roundingFDerived || '—'} decimals`;

  return (
    <>
      <FormulaPreview
        preview={formulaPreview}
        viewMode={viewMode}
        onViewModeChange={onViewModeChange}
      />

      <section className="PolynomialMeta" aria-label="Polynomial overview">
        <div className="PolynomialMeta__rootsBlock">
          <span className="PolynomialMeta__label">
            Possible root combinations
          </span>
          {preview && possibleRoots.length ? (
            <div
              className="CompactTableScroll"
              tabIndex={0}
              role="region"
              aria-label="Possible root combinations table"
            >
              <table className="CompactTable">
                <thead>
                  <tr>
                    <th scope="col">Positive</th>
                    <th scope="col">Negative</th>
                    <th scope="col">Complex</th>
                    <th scope="col">Zero</th>
                  </tr>
                </thead>
                <tbody>
                  {possibleRoots.map((roots, index) => (
                    <tr key={index}>
                      <td>{roots.positive}</td>
                      <td>{roots.negative}</td>
                      <td>{roots.complex}</td>
                      <td>{roots.zero ?? 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="PolynomialMeta__placeholder">
              {preview
                ? 'No sign combinations apply to this polynomial.'
                : 'Analysis appears once the coefficients are valid.'}
            </p>
          )}
        </div>
      </section>

      <form className="MethodForm" onSubmit={handleSubmit}>
        <div className="FieldGrid">
          <div className="Field Field--wide">
            <label className="FieldLabel" htmlFor="poly-coefficients">
              Polynomial coefficients
            </label>
            <input
              id="poly-coefficients"
              className="TextInput TextInput--code"
              type="text"
              value={values.coefficients ?? ''}
              autoComplete="off"
              spellCheck={false}
              aria-describedby="poly-coefficients-help"
              onChange={(event) =>
                updateValue('coefficients', event.target.value)
              }
            />
            <span className="FieldHelper" id="poly-coefficients-help">
              Highest degree first, separated by spaces or commas. Example:{' '}
              <code>1 -4 1 -10</code> represents x³ − 4x² + x − 10.
            </span>
          </div>

          <div className="Field">
            <label className="FieldLabel" htmlFor="poly-lowerBound">
              First endpoint x₀
            </label>
            <input
              id="poly-lowerBound"
              className="TextInput"
              type="text"
              inputMode="decimal"
              value={values.lowerBound ?? ''}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) =>
                updateValue('lowerBound', event.target.value)
              }
            />
          </div>

          <div className="Field">
            <label className="FieldLabel" htmlFor="poly-upperBound">
              Second endpoint x₁
            </label>
            <input
              id="poly-upperBound"
              className="TextInput"
              type="text"
              inputMode="decimal"
              value={values.upperBound ?? ''}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) =>
                updateValue('upperBound', event.target.value)
              }
            />
          </div>

          <div className="Field">
            <label className="FieldLabel" htmlFor="poly-stoppingRule">
              Stop when the error is
            </label>
            <select
              id="poly-stoppingRule"
              className="TextInput SelectInput"
              value={values.stoppingRule ?? 'lte'}
              onChange={(event) =>
                updateValue('stoppingRule', event.target.value)
              }
            >
              <option value="lt">&lt; — less than</option>
              <option value="lte">≤ — at most</option>
            </select>
          </div>

          <div className="Field">
            <label className="FieldLabel" htmlFor="poly-tolerance">
              Tolerance
            </label>
            <input
              id="poly-tolerance"
              className="TextInput"
              type="text"
              inputMode="decimal"
              value={values.tolerance ?? ''}
              autoComplete="off"
              spellCheck={false}
              aria-describedby="poly-tolerance-help"
              onChange={(event) => updateValue('tolerance', event.target.value)}
            />
            <span className="FieldHelper" id="poly-tolerance-help">
              Positive threshold for the stopping rule, e.g. 0.00001.
            </span>
          </div>

          <div className="Field">
            <label className="FieldLabel" htmlFor="poly-iterationLimit">
              Iteration limit
            </label>
            <input
              id="poly-iterationLimit"
              className="TextInput"
              type="text"
              inputMode="numeric"
              value={values.iterationLimit ?? ''}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) =>
                updateValue('iterationLimit', event.target.value)
              }
            />
          </div>
        </div>

        <details className="AdvancedPanel">
          <summary className="AdvancedPanel__summary">
            <span className="AdvancedPanel__title">Rounding rules</span>
            <span className="AdvancedPanel__hint">{roundingSummary}</span>
          </summary>
          <div className="AdvancedPanel__body">
            <p className="AdvancedPanel__description">
              Decimal places applied during iteration and display. Changing the
              tolerance recomputes these automatically.
            </p>
            <div className="RoundingGrid">
              {ROUNDING_FIELDS.map((field) => (
                <div className="Field Field--compact" key={field.name}>
                  <label className="FieldLabel" htmlFor={`poly-${field.name}`}>
                    {field.shortLabel}
                  </label>
                  <input
                    id={`poly-${field.name}`}
                    className="TextInput TextInput--compact"
                    type="text"
                    inputMode="numeric"
                    value={values[field.name] ?? ''}
                    autoComplete="off"
                    spellCheck={false}
                    aria-label={`Rounding decimals for ${field.shortLabel}`}
                    onChange={(event) =>
                      updateValue(field.name, event.target.value)
                    }
                  />
                </div>
              ))}
            </div>
          </div>
        </details>

        <div className="FormActions">
          <button className="PrimaryButton" type="submit">
            {ACTION_LABEL}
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
        <EmptyResult actionLabel={ACTION_LABEL} />
      )}

      <details className="ReferenceTools">
        <summary className="AdvancedPanel__summary">
          <span className="AdvancedPanel__title">Values locator</span>
          <span className="AdvancedPanel__hint">
            Tabulate f(x) and spot sign changes
          </span>
        </summary>
        <div className="ReferenceTools__body">
          {preview ? (
            <>
              <div className="RangeGrid">
                <div className="Field Field--compact">
                  <label className="FieldLabel" htmlFor="poly-rangeMin">
                    From x
                  </label>
                  <input
                    id="poly-rangeMin"
                    className="TextInput TextInput--compact"
                    type="text"
                    inputMode="decimal"
                    value={rangeMin}
                    autoComplete="off"
                    spellCheck={false}
                    onChange={(event) => setRangeMin(event.target.value)}
                  />
                </div>
                <div className="Field Field--compact">
                  <label className="FieldLabel" htmlFor="poly-rangeMax">
                    To x
                  </label>
                  <input
                    id="poly-rangeMax"
                    className="TextInput TextInput--compact"
                    type="text"
                    inputMode="decimal"
                    value={rangeMax}
                    autoComplete="off"
                    spellCheck={false}
                    onChange={(event) => setRangeMax(event.target.value)}
                  />
                </div>
                <p className="RangeHint">
                  Integer steps, clamped to −1000 through 1000.
                </p>
              </div>

              {tabulation ? (
                <>
                  <section className="ReferenceBlock">
                    <h2 className="ReferenceTitle">Sign-change intervals</h2>
                    {tabulation.signChanges.length ? (
                      <div
                        className="CompactTableScroll"
                        tabIndex={0}
                        role="region"
                        aria-label="Sign-change intervals table"
                      >
                        <table className="CompactTable">
                          <thead>
                            <tr>
                              <th scope="col">Left x</th>
                              <th scope="col">f(left)</th>
                              <th scope="col">Right x</th>
                              <th scope="col">f(right)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {tabulation.signChanges.map((pair, index) => (
                              <tr key={index}>
                                <td>{formatNumber(pair.left.x, 8)}</td>
                                <td>{formatNumber(pair.left.y, 8)}</td>
                                <td>{formatNumber(pair.right.x, 8)}</td>
                                <td>{formatNumber(pair.right.y, 8)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="ReferenceMessage">
                        No sign changes between integer points in this range.
                      </p>
                    )}
                  </section>

                  <section className="ReferenceBlock">
                    <h2 className="ReferenceTitle">Tabulated values</h2>
                    <div
                      className="CompactTableScroll"
                      tabIndex={0}
                      role="region"
                      aria-label="Tabulated polynomial values"
                    >
                      <table className="CompactTable">
                        <thead>
                          <tr>
                            <th scope="col">x</th>
                            <th scope="col">f(x)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {tabulation.values
                            .slice(0, MAX_TABULATED_ROWS)
                            .map((row) => (
                              <tr key={row.x}>
                                <td>{formatNumber(row.x, 8)}</td>
                                <td>{formatNumber(row.y, 8)}</td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                    {tabulation.values.length > MAX_TABULATED_ROWS ? (
                      <p className="ReferenceMessage">
                        Showing the first {MAX_TABULATED_ROWS} of{' '}
                        {tabulation.values.length} values.
                      </p>
                    ) : null}
                  </section>
                </>
              ) : (
                <p className="ReferenceMessage">
                  Enter finite numbers from −1000 through 1000 to tabulate the
                  polynomial.
                </p>
              )}
            </>
          ) : (
            <p className="ReferenceMessage">
              Enter valid coefficients above to tabulate values.
            </p>
          )}
        </div>
      </details>
    </>
  );
}
