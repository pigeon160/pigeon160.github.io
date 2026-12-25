/**
 * Custom Rehype plugins for clean LaTeX heading anchors, TOC raw-math capture,
 * and Pagefind deduplication of KaTeX MathML nodes.
 * Zero external dependencies so astro.config.mjs can import this directly.
 */

const HEADING_TAGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);

const STRIP_COMMAND_RE =
  /\\(?:limits|nolimits|displaystyle|textstyle|scriptstyle|scriptscriptstyle|left|right|bigl|bigr|Bigl|Bigr|biggl|biggr|Biggl|Biggr|quad|qquad|phantom\{[^}]*\})/g;

const WRAP_COMMAND_RE =
  /\\(?:operatorname|text|textrm|textsf|texttt|textbf|mathrm|mathbf|mathbb|mathcal|mathsf|mathtt|boldsymbol)\s*\{([^}]*)\}/g;

const SYMBOL_MAP = [
  [/\\le(?:q)?(?![a-zA-Z])/g, '<='],
  [/\\ge(?:q)?(?![a-zA-Z])/g, '>='],
  [/\\ne(?:q)?(?![a-zA-Z])/g, '!='],
  [/\\times(?![a-zA-Z])/g, 'x'],
  [/\\cdot(?![a-zA-Z])/g, ' '],
  [/\\mid(?![a-zA-Z])/g, ' '],
  [/\\nmid(?![a-zA-Z])/g, ' '],
  [/\\sum(?![a-zA-Z])/g, 'sum'],
  [/\\prod(?![a-zA-Z])/g, 'prod'],
  [/\\bmod(?![a-zA-Z])/g, 'mod'],
  [/\\pmod(?![a-zA-Z])/g, 'mod'],
  [/\\infty(?![a-zA-Z])/g, 'inf'],
  [/\\lfloor(?![a-zA-Z])/g, ' '],
  [/\\rfloor(?![a-zA-Z])/g, ' '],
  [/\\lceil(?![a-zA-Z])/g, ' '],
  [/\\rceil(?![a-zA-Z])/g, ' '],
  [/\\(?:dots|cdots|ldots)(?![a-zA-Z])/g, ' '],
];

/**
 * Strip LaTeX formatting commands, braces, and backslashes to produce a clean,
 * readable plain-text label suitable for URL slugs.
 * @param {string} tex
 * @returns {string}
 */
export function cleanTexForSlug(tex) {
  let out = String(tex ?? '');
  out = out.replace(STRIP_COMMAND_RE, ' ');
  // Unwrap nested formatting wrappers up to a few passes
  for (let i = 0; i < 3; i++) {
    const next = out.replace(WRAP_COMMAND_RE, '$1');
    if (next === out) break;
    out = next;
  }
  for (const [re, replacement] of SYMBOL_MAP) {
    out = out.replace(re, replacement);
  }
  out = out.replace(/\\([a-zA-Z]+)/g, '$1');
  out = out.replace(/\\([^a-zA-Z])/g, ' ');
  out = out.replace(/[{}]/g, '');
  out = out.replace(/[\^_]/g, ' ');
  out = out.replace(/\s+/g, ' ').trim();
  return out;
}

/**
 * Deterministic CJK + ASCII heading slug generator with deduplication counts.
 * @param {string} text
 * @param {Map<string, number>} [counts]
 * @returns {string}
 */
export function slugifyHeading(text, counts = new Map()) {
  let base = String(text ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\u0000-\u001f\u007f]/g, '')
    // Convert common math symbols / operators to readable separators
    .replace(/[()[\]{}<>=+,.:;!?/\\|'"`~@#$%^&*，。；：（）【】“”‘’？！、·—–]/g, ' ')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');

  if (!base) {
    base = 'section';
  }

  const prev = counts.get(base);
  if (prev === undefined) {
    counts.set(base, 0);
    return base;
  }
  const next = prev + 1;
  counts.set(base, next);
  return `${base}-${next}`;
}

function getClassList(node) {
  const cls = node?.properties?.className;
  if (Array.isArray(cls)) return cls.map(String);
  if (typeof cls === 'string') return cls.split(/\s+/).filter(Boolean);
  return [];
}

function isRemarkMathCodeNode(node) {
  if (!node || node.type !== 'element' || node.tagName !== 'code') return false;
  const classes = getClassList(node);
  return (
    classes.includes('language-math') ||
    classes.includes('math-inline') ||
    classes.includes('math-display')
  );
}

function extractNodeText(node) {
  if (!node) return '';
  if (node.type === 'text' || node.type === 'raw') return String(node.value ?? '');
  if (Array.isArray(node.children)) {
    return node.children.map(extractNodeText).join('');
  }
  return '';
}

function collectHeadingContent(node) {
  let rawWithDollars = '';
  let plainForSlug = '';
  let hasMath = false;

  function walk(cur) {
    if (!cur) return;
    if (cur.type === 'text' || cur.type === 'raw') {
      const val = String(cur.value ?? '');
      rawWithDollars += val;
      plainForSlug += val;
      return;
    }
    if (cur.type === 'element' && isRemarkMathCodeNode(cur)) {
      hasMath = true;
      const tex = extractNodeText(cur).trim();
      rawWithDollars += `$${tex}$`;
      plainForSlug += cleanTexForSlug(tex);
      return;
    }
    if (Array.isArray(cur.children)) {
      for (const child of cur.children) {
        walk(child);
      }
    }
  }

  walk(node);
  return { rawWithDollars: rawWithDollars.trim(), plainForSlug: plainForSlug.trim(), hasMath };
}

function walkHast(node, visitor) {
  if (!node) return;
  visitor(node);
  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      walkHast(child, visitor);
    }
  }
}

/**
 * Rehype plugin that MUST run BEFORE rehype-katex.
 * Captures raw LaTeX inside headings into `file.data.astro.frontmatter.__headingRawMap`
 * and assigns a clean `id` attribute to math-containing headings so Astro's built-in
 * `rehypeHeadingIds` preserves it instead of concatenating MathML + annotation + HTML.
 */
export function rehypeCollectCleanHeadingMath() {
  return (tree, file) => {
    const slugCounts = new Map();
    /** @type {Record<string, string>} */
    const headingRawMap = {};
    let foundMathHeading = false;

    walkHast(tree, (node) => {
      if (node.type !== 'element' || !HEADING_TAGS.has(node.tagName)) return;
      const { rawWithDollars, plainForSlug, hasMath } = collectHeadingContent(node);
      node.properties = node.properties || {};

      if (hasMath) {
        foundMathHeading = true;
        if (typeof node.properties.id !== 'string' || !node.properties.id.trim()) {
          node.properties.id = slugifyHeading(plainForSlug, slugCounts);
        } else {
          slugCounts.set(node.properties.id, 0);
        }
        headingRawMap[node.properties.id] = rawWithDollars;
      } else {
        // Reserve slug in map to avoid collisions with math headings
        slugifyHeading(plainForSlug, slugCounts);
      }
    });

    if (foundMathHeading && file) {
      file.data = file.data || {};
      file.data.astro = file.data.astro || {};
      file.data.astro.frontmatter = file.data.astro.frontmatter || {};
      file.data.astro.frontmatter.__headingRawMap = {
        ...(file.data.astro.frontmatter.__headingRawMap || {}),
        ...headingRawMap,
      };
    }
  };
}

/**
 * Rehype plugin that MUST run AFTER rehype-katex.
 * Marks `.katex-mathml` spans with `data-pagefind-ignore="all"` so Pagefind
 * doesn't index every formula multiple times.
 */
export function rehypeKatexPagefindIgnore() {
  return (tree) => {
    walkHast(tree, (node) => {
      if (node.type !== 'element' || node.tagName !== 'span') return;
      const classes = getClassList(node);
      if (classes.includes('katex-mathml')) {
        node.properties = node.properties || {};
        node.properties['data-pagefind-ignore'] = 'all';
      }
    });
  };
}
