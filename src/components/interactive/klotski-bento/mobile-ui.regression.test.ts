// @ts-expect-error @types/node is not installed in this repo; Vitest runs in node environment
import { readFileSync, readdirSync, statSync } from 'node:fs';
// @ts-expect-error @types/node is not installed in this repo; Vitest runs in node environment
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// @ts-expect-error @types/node is not installed in this repo; Vitest runs in node environment
const ROOT = resolve(process.cwd());

function readText(relPath: string): string {
  return readFileSync(join(ROOT, relPath), 'utf8');
}

function collectTsFiles(dirRel: string): string[] {
  const abs = join(ROOT, dirRel);
  const out: string[] = [];
  for (const name of readdirSync(abs)) {
    const full = join(abs, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      out.push(...collectTsFiles(join(dirRel, name)));
    } else if (/\.ts$/.test(name) && !/\.test\.ts$/.test(name)) {
      out.push(join(dirRel, name));
    }
  }
  return out;
}

describe('Mobile UI, Easter egg & architecture regression guards', () => {
  const klotski = readText('src/components/interactive/klotski-bento/KlotskiBento.tsx');
  const globalCss = readText('src/styles/global.css');
  const header = readText('src/components/common/Header.astro');
  const baseLayout = readText('src/layouts/BaseLayout.astro');

  it('keeps relic celebration banner strictly centered (no Tailwind translate stacking)', () => {
    const bannerMatch = klotski.match(/className="([^"]*relic-banner[^"]*)"/);
    expect(bannerMatch, 'relic-banner element should exist').not.toBeNull();
    expect(bannerMatch![1]).not.toContain('-translate-x-1/2');

    const cssBlock = globalCss.match(/\.relic-banner\s*\{([^}]*)\}/);
    expect(cssBlock, '.relic-banner CSS rule should exist').not.toBeNull();
    expect(cssBlock![1]).toContain('transform: translateX(-50%)');
  });

  it('keeps mobile Easter egg triggers active and touch-friendly', () => {
    // doubleEgg must be clearable on mobile too (never gated behind isDesktop)
    expect(klotski).toContain('onClear={handleToyClear}');
    expect(klotski).not.toMatch(/onClear=\{isDesktop\s*\?/);

    // Footer steel helmet chime keeps generous mobile tap target
    const helmetMatch = baseLayout.match(/data-helmet-chime[\s\S]{0,300}?class="([^"]+)"/);
    expect(helmetMatch, 'data-helmet-chime button should exist').not.toBeNull();
    expect(helmetMatch![1]).toContain('min-h-[34px]');
    expect(helmetMatch![1]).toContain('min-w-[34px]');
  });

  it('keeps Klotski modes simplified, overlays cleared, and omikuji formatted', () => {
    expect(klotski).not.toContain('slideMode');
    expect(klotski).not.toContain('setSlideMode');
    expect(klotski).toContain('mobileKlotskiOpen');
    expect(klotski).toContain('返回浏览');
    expect(klotski).toContain('{diaryOpen && !isPlayOverlay && (');
    expect(klotski).toContain("{fortuneOpen && !isPlayOverlay && relics.includes('rationEmpty') && (");
    expect(klotski).toContain('LUCKY KEY // {renderLuckyKey(OMIKUJI_POOL[fortuneIdx].key)}');
  });

  it('keeps mobile header protected against overflow when all relic buttons are unlocked', () => {
    expect(header).toMatch(/<span[^>]*truncate[^>]*>\{SITE\.name\}<\/span>/);
    const rssLink = header.match(/href="\/rss\.xml"[\s\S]{0,240}?class="([^"]+)"/);
    expect(rssLink, 'header RSS link should exist').not.toBeNull();
    expect(rssLink![1]).toContain('hidden');
    expect(rssLink![1]).toContain('sm:inline-flex');
  });

  it('keeps pure algorithm and puzzle engines free of DOM/framework/eval APIs', () => {
    const engineFiles = [
      ...collectTsFiles('src/lib/nt'),
      'src/components/interactive/lights-out/engine.ts',
      'src/components/interactive/eightfold-sundial/engine.ts',
      'src/components/interactive/klotski-bento/engine.ts',
      'src/components/interactive/three-topics/engine.ts',
    ];
    const forbidden = /\b(from\s+['"](?:react|astro)[^'"]*['"]|window\.|document\.|eval\(|new\s+Function)\b/;
    const violations: string[] = [];
    for (const rel of engineFiles) {
      const src = readText(rel);
      if (forbidden.test(src)) {
        violations.push(rel);
      }
    }
    expect(violations).toEqual([]);
  });

  it('keeps unpublished eightfold-sundial lab entry in draft mode', () => {
    const mdx = readText('src/content/lab/eightfold-sundial.mdx');
    const frontmatter = mdx.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    expect(frontmatter, 'frontmatter should exist').not.toBeNull();
    expect(frontmatter![1]).toMatch(/^draft:\s*true\s*$/m);
  });
});
