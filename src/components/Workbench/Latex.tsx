import { useEffect, useState } from 'react';

type KatexModule = typeof import('katex');

let katexLoader: Promise<KatexModule> | null = null;

const loadKatex = (): Promise<KatexModule> => {
  if (!katexLoader) {
    katexLoader = Promise.all([
      import('katex'),
      import('katex/dist/katex.min.css'),
    ])
      .then(([module]) => module)
      .catch((error) => {
        katexLoader = null;
        throw error;
      });
  }

  return katexLoader;
};

interface Props {
  math: string;
  displayMode?: boolean;
  className?: string;
}

/**
 * Lazily loads KaTeX so the initial page bundle stays small. While loading (or
 * if rendering fails) the raw math text is shown instead.
 */
export default function Latex({ math, displayMode = true, className }: Props) {
  const [html, setHtml] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setHtml(null);

    loadKatex()
      .then((module) => {
        if (cancelled) return;

        try {
          const markup = module.default.renderToString(math, {
            displayMode,
            throwOnError: true,
            strict: 'ignore',
            trust: false,
          });
          setHtml(markup);
        } catch {
          setHtml('');
        }
      })
      .catch(() => {
        if (!cancelled) setHtml('');
      });

    return () => {
      cancelled = true;
    };
  }, [math, displayMode]);

  const classes = className ? `LatexRenderer ${className}` : 'LatexRenderer';

  if (html) {
    return (
      <span className={classes} dangerouslySetInnerHTML={{ __html: html }} />
    );
  }

  if (html === '') {
    return <code className="LatexFallback">{math}</code>;
  }

  return <code className="LatexFallback LatexFallback--loading">{math}</code>;
}
