import { useEffect, useRef } from 'react';

import type { NumericalResult } from '@Numerical';

export function ErrorAlert({ message }: { message: string }) {
  return (
    <div className="ResultError" role="alert">
      <strong className="ResultError__title">
        Couldn&apos;t compute results
      </strong>
      <p className="ResultError__message">{message}</p>
    </div>
  );
}

export function EmptyResult({ actionLabel }: { actionLabel: string }) {
  return (
    <div className="ResultEmpty">
      <p>
        Inputs are prefilled with an example. Select{' '}
        <strong>{actionLabel}</strong> to see the summary and working here.
      </p>
    </div>
  );
}

export default function ResultView({ result }: { result: NumericalResult }) {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const bounds = section.getBoundingClientRect();
    if (bounds.top > window.innerHeight - 100) {
      const reduceMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches;

      section.scrollIntoView({
        behavior: reduceMotion ? 'auto' : 'smooth',
        block: 'start',
      });
    }
  }, [result]);

  return (
    <section
      ref={sectionRef}
      className="ResultView"
      aria-label="Results"
      aria-live="polite"
    >
      <dl className="ResultSummary">
        {result.summary.map((item, index) => (
          <div className="ResultSummary__item" key={`${item.label}-${index}`}>
            <dt className="ResultSummary__label">{item.label}</dt>
            <dd className="ResultSummary__value">{item.value}</dd>
          </div>
        ))}
      </dl>

      {result.notes && result.notes.length ? (
        <div className="ResultNotes">
          <strong className="ResultNotes__title">Notes</strong>
          <ul className="ResultNotes__list">
            {result.notes.map((note, index) => (
              <li key={`${index}-${note}`}>{note}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {result.tables?.map((table, tableIndex) => {
        const title = table.title ?? `Result table ${tableIndex + 1}`;

        return (
          <section className="ResultTable" key={`${title}-${tableIndex}`}>
            <h2 className="ResultTable__title">{title}</h2>
            <div
              className="ResultTable__scroll"
              tabIndex={0}
              role="region"
              aria-label={`${title} table`}
            >
              <table className="ResultTable__table">
                <thead>
                  <tr>
                    {table.columns.map((column, columnIndex) => (
                      <th key={`${column}-${columnIndex}`} scope="col">
                        {column}
                      </th>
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
          </section>
        );
      })}

      <p className="ResultFootnote">
        Computed in your browser with IEEE-754 double precision. Displayed
        values are rounded; residuals near zero may be floating-point noise.
      </p>
    </section>
  );
}
