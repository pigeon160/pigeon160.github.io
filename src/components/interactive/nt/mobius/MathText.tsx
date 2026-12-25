import katex from 'katex';
import { memo, useMemo } from 'react';
import type { ComplexityClass } from '@/lib/nt/spnf/ast';

export interface MathTextProps {
  text: string;
  className?: string;
}

export const COMPLEXITY_LATEX: Record<ComplexityClass, string> = {
  'O(1)': 'O(1)',
  'O(sqrt(N))': 'O(\\sqrt{N})',
  'O(sqrt(N) log N)': 'O(\\sqrt{N} \\log N)',
  'O(N^(2/3))': 'O(N^{2/3})',
  'O(N / log N)': 'O(N / \\log N)',
  'O(N)': 'O(N)',
  'O(N log log N)': 'O(N \\log\\log N)',
  'O(N log N)': 'O(N \\log N)',
  'O(NM)': 'O(NM)',
  'O(NM log N)': 'O(NM \\log N)',
};

export function formatComplexityTex(c: ComplexityClass): string {
  return COMPLEXITY_LATEX[c] ?? c;
}

export const KatexInline = memo(function KatexInline({
  tex,
  className = '',
}: {
  tex: string;
  className?: string;
}) {
  const html = useMemo(
    () =>
      katex
        .renderToString(tex, {
          throwOnError: false,
          displayMode: false,
          strict: 'ignore',
        })
        .replace(
          '<span class="katex-mathml">',
          '<span class="katex-mathml" data-pagefind-ignore="all">'
        ),
    [tex]
  );

  return (
    <span
      className={`inline-flex max-w-full items-center align-baseline leading-none [&_.katex]:text-[1.02em] ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
});

export const KatexBlock = memo(function KatexBlock({
  tex,
  className = '',
}: {
  tex: string;
  className?: string;
}) {
  const html = useMemo(
    () =>
      katex
        .renderToString(tex, {
          throwOnError: false,
          displayMode: true,
          strict: 'ignore',
        })
        .replace(
          '<span class="katex-mathml">',
          '<span class="katex-mathml" data-pagefind-ignore="all">'
        ),
    [tex]
  );

  return (
    <div
      className={`w-full overflow-x-auto py-1 text-[var(--text-primary)] [&_.katex-display]:my-1 ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
});

/**
 * Strips `$...$` delimiters and common LaTeX commands for plain-text native tooltip (`title`) attributes.
 */
export function stripMathDelimiters(text: string): string {
  return text
    .replace(/\$([^$]+)\$/g, (_, inner: string) =>
      inner
        .replace(/\\sum/g, '∑')
        .replace(/\\prod/g, '∏')
        .replace(/\\lfloor/g, '⌊')
        .replace(/\\rfloor/g, '⌋')
        .replace(/\\gcd/g, 'gcd')
        .replace(/\\mathrm\{([^}]*)\}/g, '$1')
        .replace(/\\mathbf\{1\}/g, '1')
        .replace(/\\mathbb\{P\}/g, 'ℙ')
        .replace(/\\varphi/g, 'φ')
        .replace(/\\mu/g, 'μ')
        .replace(/\\varepsilon/g, 'ε')
        .replace(/\\sigma_1/g, 'σ₁')
        .replace(/\\sigma/g, 'σ')
        .replace(/\\cdot/g, '·')
        .replace(/\\mid/g, '|')
        .replace(/\\in/g, '∈')
        .replace(/\\sqrt\{([^}]*)\}/g, '√$1')
        .replace(/\\log\\log/g, 'log log')
        .replace(/\\bigl|\\bigr|\\!/g, '')
        .replace(/[{}]/g, '')
        .replace(/\\/g, '')
    )
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Renders mixed CJK/ASCII prose containing inline `$...$` LaTeX segments via KaTeX.
 */
const MathText = memo(function MathText({ text, className = '' }: MathTextProps) {
  const parts = useMemo(() => {
    if (!text.includes('$')) return null;
    const out: Array<{ isMath: boolean; value: string }> = [];
    let lastIndex = 0;
    const re = /\$([^$]+)\$/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      if (m.index > lastIndex) {
        out.push({ isMath: false, value: text.slice(lastIndex, m.index) });
      }
      out.push({ isMath: true, value: m[1] });
      lastIndex = re.lastIndex;
    }
    if (lastIndex < text.length) {
      out.push({ isMath: false, value: text.slice(lastIndex) });
    }
    return out;
  }, [text]);

  if (!parts) {
    return <span className={className}>{text}</span>;
  }

  return (
    <span className={className}>
      {parts.map((part, idx) =>
        part.isMath ? (
          <KatexInline key={idx} tex={part.value} className="mx-[0.06em]" />
        ) : (
          <span key={idx}>{part.value}</span>
        )
      )}
    </span>
  );
});

export default MathText;
