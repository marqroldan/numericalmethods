import { useMemo, useState } from 'react';

import ExpressionMethodWorkspace from './ExpressionMethodWorkspace';
import PolynomialRootWorkspace from './PolynomialRootWorkspace';
import type { FormulaViewMode } from './formulaBuilders';
import {
  METHOD_GROUPS,
  NAVIGATION_METHODS,
  filterMethodGroups,
  getActionLabel,
} from './navigation';
import './styles.scss';

const DEFAULT_METHOD_ID = 'bisection';

function SyntaxGuide() {
  return (
    <details className="SyntaxGuide">
      <summary className="SyntaxGuide__summary">Expression syntax</summary>
      <div className="SyntaxGuide__body">
        <p>
          <strong>Operators:</strong> + − × ÷ ^ and parentheses. Implicit
          products such as <code>2x</code>, <code>3sin(x)</code>, and{' '}
          <code>(x+1)(x-1)</code> work.
        </p>
        <p>
          <strong>Constants:</strong> <code>pi</code>, <code>e</code>,{' '}
          <code>tau</code>.
        </p>
        <p>
          <strong>Functions:</strong> sin, cos, tan, sec, csc, cot, asin/arcsin,
          acos/arccos, atan/arctan, sinh, cosh, tanh, exp, ln/log, log10, log2,
          sqrt, cbrt, abs, sign, floor, ceil, round, pow, atan2, hypot, min,
          max.
        </p>
        <p>
          <strong>Variables:</strong> ODE expressions use <code>x</code> and{' '}
          <code>y</code>; second-order BVP expressions use <code>x</code>,{' '}
          <code>y</code>, and <code>yp</code> for y′. Angles are radians.
        </p>
        <p>
          <strong>LaTeX input:</strong> expression fields also accept commands
          such as <code>{'\\frac{a}{b}'}</code>, <code>{'\\sqrt{x}'}</code>,{' '}
          <code>{'\\sqrt[3]{x}'}</code>, <code>{'x^{2}'}</code>,{' '}
          <code>{'\\pi'}</code>, <code>{'\\cdot'}</code>, and{' '}
          <code>{'\\sin\\left(x\\right)'}</code>. Dollar signs around the whole
          expression are optional.
        </p>
        <p>
          <strong>Equation preview:</strong> use the <code>Text</code> /{' '}
          <code>LaTeX</code> switch on the preview card to change how the
          current equations are displayed. Inputs below stay editable in either
          mode.
        </p>
        <p>
          <strong>Precision:</strong> computation uses your browser&apos;s
          IEEE-754 double-precision arithmetic. Values such as{' '}
          <code>0.1 + 0.2</code> or <code>sin(pi)</code> may leave tiny rounding
          residuals instead of exact mathematical results. Operators are parsed
          by the app, so <code>^</code> is exponentiation (not bitwise XOR), and
          trigonometry uses radians.
        </p>
      </div>
    </details>
  );
}

export default function Workbench() {
  const [selectedMethodId, setSelectedMethodId] =
    useState<string>(DEFAULT_METHOD_ID);
  const [query, setQuery] = useState('');
  const [viewMode, setViewMode] = useState<FormulaViewMode>('latex');

  const filteredGroups = useMemo(() => filterMethodGroups(query), [query]);
  const selectedMethod =
    NAVIGATION_METHODS.find((method) => method.id === selectedMethodId) ??
    NAVIGATION_METHODS[0];
  const actionLabel = getActionLabel(selectedMethod);
  const matchingCount = filteredGroups.reduce(
    (total, group) => total + group.methods.length,
    0,
  );
  const isFiltered = query.trim().length > 0;

  return (
    <div className="Workbench">
      <aside className="Sidebar" aria-label="Method navigation">
        <div className="Brand">
          <div className="Brand__mark" aria-hidden="true">
            <svg
              viewBox="0 0 32 32"
              width="20"
              height="20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M5 5v22h22" />
              <path d="M8 24c4-1 5-11 10-14 3-2 5-2 8-3" />
              <circle
                cx="14"
                cy="18"
                r="1.8"
                fill="currentColor"
                stroke="none"
              />
            </svg>
          </div>
          <div>
            <p className="Brand__name">Numerical Methods</p>
            <p className="Brand__caption">Interactive method reference</p>
          </div>
        </div>

        <div className="MethodSearch">
          <label className="srOnly" htmlFor="method-search">
            Find a method
          </label>
          <input
            id="method-search"
            className={
              query
                ? 'MethodSearch__input MethodSearch__input--clearable'
                : 'MethodSearch__input'
            }
            type="search"
            placeholder="Find a method…"
            value={query}
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => setQuery(event.target.value)}
          />
          {query ? (
            <button
              type="button"
              className="MethodSearch__clear"
              aria-label="Clear method search"
              onClick={() => setQuery('')}
            >
              Clear
            </button>
          ) : null}
        </div>

        {isFiltered ? (
          <p className="MethodSearch__status" role="status">
            {matchingCount === 1
              ? '1 method matches'
              : `${matchingCount} methods match`}
          </p>
        ) : null}

        <nav className="MethodNav" aria-label="All methods">
          {filteredGroups.length === 0 ? (
            <div className="SidebarEmpty" role="status">
              <p>No methods match “{query.trim()}”.</p>
              <p>Try a method name, a topic, or a keyword like “complex”.</p>
              <button
                type="button"
                className="SecondaryButton SecondaryButton--small"
                onClick={() => setQuery('')}
              >
                Clear search
              </button>
            </div>
          ) : (
            filteredGroups.map((group) => (
              <div className="NavGroup" key={group.family.id}>
                <h2 className="NavGroup__title">{group.family.label}</h2>
                <ul className="NavGroup__list">
                  {group.methods.map((method) => {
                    const isActive = method.id === selectedMethod.id;

                    return (
                      <li key={method.id}>
                        <button
                          type="button"
                          className={
                            isActive
                              ? 'MethodLink MethodLink--active'
                              : 'MethodLink'
                          }
                          aria-current={isActive ? 'page' : undefined}
                          onClick={() => setSelectedMethodId(method.id)}
                        >
                          <span>{method.label}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          )}
        </nav>
      </aside>

      <header className="MobileBar">
        <div className="Brand Brand--mobile">
          <div className="Brand__mark" aria-hidden="true">
            <svg
              viewBox="0 0 32 32"
              width="18"
              height="18"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M5 5v22h22" />
              <path d="M8 24c4-1 5-11 10-14 3-2 5-2 8-3" />
              <circle
                cx="14"
                cy="18"
                r="1.8"
                fill="currentColor"
                stroke="none"
              />
            </svg>
          </div>
          <p className="Brand__name">Numerical Methods</p>
        </div>
        <div className="MobilePicker">
          <label className="srOnly" htmlFor="mobile-method-select">
            Choose a method
          </label>
          <select
            id="mobile-method-select"
            className="MobilePicker__select"
            value={selectedMethod.id}
            onChange={(event) => setSelectedMethodId(event.target.value)}
          >
            {METHOD_GROUPS.map((group) => (
              <optgroup key={group.family.id} label={group.family.label}>
                {group.methods.map((method) => (
                  <option key={method.id} value={method.id}>
                    {method.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
      </header>

      <div className="Workbench__main">
        <main className="Workspace">
          <header className="MethodHeader">
            <div className="MethodHeader__text">
              <h1 className="MethodTitle">{selectedMethod.label}</h1>
              <p className="MethodDescription">{selectedMethod.description}</p>
            </div>
            {selectedMethod.source === 'expression' ? <SyntaxGuide /> : null}
          </header>

          {selectedMethod.source === 'polynomial' ? (
            <PolynomialRootWorkspace
              key={selectedMethod.id}
              method={selectedMethod}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
            />
          ) : (
            <ExpressionMethodWorkspace
              key={selectedMethod.id}
              method={selectedMethod}
              actionLabel={actionLabel}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
            />
          )}
        </main>
      </div>
    </div>
  );
}
