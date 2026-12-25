import katex from 'katex';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Resolve the display label for a TOC heading, preferring the captured raw-math
 * string from `rehypeCollectCleanHeadingMath` when available.
 */
export function resolveTocLabel(
  slug: string,
  fallbackText: string,
  headingRawMap?: Record<string, string>
): string {
  const mapped = headingRawMap?.[slug];
  if (typeof mapped === 'string' && mapped.trim().length > 0) {
    return mapped;
  }
  return fallbackText;
}

/**
 * Render a TOC heading label containing inline `$...$` LaTeX segments into safe
 * lightweight HTML using KaTeX HTML-only output. Strips `\limits` / `\displaystyle`
 * so stacked bounds don't blow up narrow sidebar heights.
 */
export function renderTocLabelHtml(label: string): string {
  if (!label.includes('$')) {
    return escapeHtml(label);
  }

  let html = '';
  let lastIndex = 0;
  const re = /\$([^$]+)\$/g;
  let match: RegExpExecArray | null;

  while ((match = re.exec(label)) !== null) {
    if (match.index > lastIndex) {
      html += escapeHtml(label.slice(lastIndex, match.index));
    }
    const cleanTex = match[1]
      .replace(/\\(?:limits|nolimits|displaystyle)(?![a-zA-Z])/g, '')
      .trim();
    html += katex.renderToString(cleanTex, {
      displayMode: false,
      throwOnError: false,
      output: 'html',
      strict: 'ignore',
    });
    lastIndex = re.lastIndex;
  }

  if (lastIndex < label.length) {
    html += escapeHtml(label.slice(lastIndex));
  }

  return html;
}
