import Latex from './Latex';
import type {
  FormulaPreview as FormulaPreviewData,
  FormulaViewMode,
} from './formulaBuilders';

interface Props {
  preview: FormulaPreviewData;
  viewMode: FormulaViewMode;
  onViewModeChange: (mode: FormulaViewMode) => void;
}

export default function FormulaPreview({
  preview,
  viewMode,
  onViewModeChange,
}: Props) {
  return (
    <section className="FormulaCard" aria-label="Equation preview">
      <div className="FormulaCard__header">
        <span className="FormulaCard__label">Equation preview</span>
        <div
          className="ViewToggle"
          role="group"
          aria-label="Equation preview format"
        >
          <button
            type="button"
            className={
              viewMode === 'text'
                ? 'ViewToggle__button ViewToggle__button--active'
                : 'ViewToggle__button'
            }
            aria-pressed={viewMode === 'text'}
            onClick={() => onViewModeChange('text')}
          >
            Text
          </button>
          <button
            type="button"
            className={
              viewMode === 'latex'
                ? 'ViewToggle__button ViewToggle__button--active'
                : 'ViewToggle__button'
            }
            aria-pressed={viewMode === 'latex'}
            onClick={() => onViewModeChange('latex')}
          >
            LaTeX
          </button>
        </div>
      </div>

      <div className="FormulaCard__lines">
        {preview.lines.map((line, index) =>
          viewMode === 'latex' && line.latex ? (
            <div className="FormulaCard__math" key={index}>
              <Latex math={line.latex} displayMode />
            </div>
          ) : (
            <code className="FormulaCard__text" key={index}>
              {line.text}
            </code>
          ),
        )}
      </div>
      <p className="FormulaCard__note">
        <span>
          Preview reflects your input. Computation uses browser IEEE-754
          double-precision numbers, so results may differ slightly from exact
          arithmetic.
        </span>
      </p>
    </section>
  );
}
