import { describe, expect, it } from 'vitest';
import { fs, os, path, spawnSync } from './_node.ts';
import { evaluatePageBudget } from './build-pdf.ts';
import {
  computeKactlHash,
  computeTemplateHashReport,
  stripStandardHeader,
} from './hasher.ts';

function runShellKactlPipeline(source: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trd-kactl-'));
  const file = path.join(dir, 'sample.cpp');
  try {
    fs.writeFileSync(file, source, 'utf8');
    const res = spawnSync(
      'bash',
      ['-c', `cpp -dD -P -fpreprocessed "${file}" | tr -d '[:space:]' | md5sum | cut -c-6`],
      { encoding: 'utf8', timeout: 10000, stdio: 'pipe' },
    );
    if (res.error || res.status !== 0) {
      throw new Error(`shell pipeline failed: ${res.stderr || res.error?.message}`);
    }
    return (res.stdout || '').trim();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

describe('trd phase3 — KACTL hash golden consistency', () => {
  it('matches the exact Linux contest pipeline byte-for-byte', () => {
    const baseCode = [
      '// @name Sample Dinic (01-graph)',
      '// @author pigeon | AC: https://www.luogu.com.cn/problem/P3376',
      '// @complexity Time: O(V^2 E) | Space: O(V + E)',
      '// @indexing 0-based | Reset: new instance',
      '// @notes sample notes',
      '',
      '#include <bits/stdc++.h>',
      '/* block comment',
      '   spanning multiple lines */',
      'struct Demo {',
      '  int n;',
      '  // inline comment',
      '  int add(int a, int b) {',
      '    return a + b;',
      '  }',
      '};',
      '',
    ].join('\n');

    const pipelineHash = runShellKactlPipeline(baseCode);
    const tsHash = computeKactlHash(baseCode);
    expect(tsHash).toBe(pipelineHash);
    expect(tsHash).toMatch(/^[0-9a-f]{6}$/);

    // Changing only comments, blank lines, indentation, or 5-line header MUST keep hash unchanged.
    const reformatted = [
      '// @name Completely Different Header',
      '// @author someone-else',
      '',
      '#include <bits/stdc++.h>',
      'struct Demo{int n;/* x */int add(int a,int b){return a+b;}};',
    ].join('\n');
    expect(computeKactlHash(reformatted)).toBe(tsHash);

    // Changing a single code token MUST change hash.
    const modified = baseCode.replace('return a + b;', 'return a - b;');
    expect(computeKactlHash(modified)).not.toBe(tsHash);
  });

  it('strips standard // @... header cleanly', () => {
    const src = '// @name A\n// @author B\n\nstruct X {};\n';
    const stripped = stripStandardHeader(src);
    expect(stripped.headerLineCount).toBe(3);
    expect(stripped.body).toBe('struct X {};\n');
  });
});

describe('trd phase3 — long template chunk hashes', () => {
  it('computes per-section chunk hashes when effective lines > 60 with // --- markers', () => {
    const header = [
      '// @name LongSeg',
      '// @author alice',
      '// @complexity O(log n)',
      '// @indexing 0-based',
      '// @notes chunk test',
      '',
    ];
    const part1 = ['// --- build'];
    for (let i = 0; i < 32; i += 1) {
      part1.push(`int build_${i}() { return ${i}; }`);
    }
    const part2 = ['// --- query'];
    for (let i = 0; i < 32; i += 1) {
      part2.push(`int query_${i}() { return ${i * 2}; }`);
    }
    const fullSrc = [...header, ...part1, ...part2, ''].join('\n');
    const report = computeTemplateHashReport(fullSrc);

    expect(report.effectiveLineCount).toBeGreaterThan(60);
    expect(report.full).toBe(runShellKactlPipeline(fullSrc));
    expect(report.chunks).toHaveLength(2);

    expect(report.chunks[0].label).toBe('build');
    expect(report.chunks[0].startLine).toBe(header.length + 1);
    expect(report.chunks[0].endLine).toBe(header.length + part1.length);
    expect(report.chunks[0].hash).toBe(runShellKactlPipeline(`${part1.join('\n')}\n`));

    expect(report.chunks[1].label).toBe('query');
    expect(report.chunks[1].startLine).toBe(header.length + part1.length + 1);
    expect(report.chunks[1].endLine).toBe(header.length + part1.length + part2.length);
    expect(report.chunks[1].codeStartLine).toBe(part1.length + 1);
    expect(report.chunks[1].codeEndLine).toBe(part1.length + part2.length);
    expect(report.chunks[1].hash).toBe(runShellKactlPipeline(`${part2.join('\n')}\n`));
  });

  it('auto-splits templates >= 35 effective lines without // --- markers and aligns PDF code lines', () => {
    const header = [
      '// @name AutoChunk',
      '// @author alice',
      '// @complexity O(n)',
      '// @indexing 1-based',
      '// @notes auto chunk test',
      '',
    ];
    const bodyLines: string[] = ['struct AutoDemo {'];
    for (let i = 0; i < 20; i += 1) {
      bodyLines.push(`  int f${i}() { return ${i}; }`);
    }
    bodyLines.push('}');
    for (let i = 20; i < 42; i += 1) {
      bodyLines.push(`int g${i}(int x) { return x + ${i}; }`);
    }
    const fullSrc = [...header, ...bodyLines, ''].join('\n');
    const report = computeTemplateHashReport(fullSrc);

    expect(report.effectiveLineCount).toBe(bodyLines.length);
    expect(report.full).toBe(runShellKactlPipeline(fullSrc));
    expect(report.chunks.length).toBeGreaterThanOrEqual(2);
    expect(report.chunks[0].label).toBe('P1');
    expect(report.chunks[0].codeStartLine).toBe(1);
    expect(report.chunks[report.chunks.length - 1].codeEndLine).toBe(bodyLines.length);

    let prevCodeEnd = 0;
    for (const c of report.chunks) {
      expect(c.codeStartLine).toBe(prevCodeEnd + 1);
      prevCodeEnd = c.codeEndLine as number;
      const seg = bodyLines.slice((c.codeStartLine as number) - 1, c.codeEndLine).join('\n') + '\n';
      expect(c.hash).toBe(runShellKactlPipeline(seg));
    }
  });
});

describe('trd phase3 — 25-page hard budget gate', () => {
  const sampleCategories = [
    { id: '01-graph', name: '01. 图论与网络流', pages: 5 },
    { id: '02-ds', name: '02. 数据结构', pages: 6 },
  ];
  const sampleTop = [
    { id: '01-graph/dinic', name: 'Dinic 最大流', lineCount: 83 },
    { id: '02-ds/dsu', name: '并查集 DSU', lineCount: 48 },
  ];

  it('passes when total pages <= maxPages', () => {
    const res = evaluatePageBudget({
      pageCount: 25,
      maxPages: 25,
      categoryPages: sampleCategories,
      topTemplates: sampleTop,
    });
    expect(res.ok).toBe(true);
    expect(res.blocked).toBe(false);
    expect(res.overflowPages).toBe(0);
  });

  it('blocks when total pages > maxPages and reports categories & top templates', () => {
    const res = evaluatePageBudget({
      pageCount: 27,
      maxPages: 25,
      categoryPages: sampleCategories,
      topTemplates: sampleTop,
    });
    expect(res.ok).toBe(false);
    expect(res.blocked).toBe(true);
    expect(res.overflowPages).toBe(2);
    const joined = res.summaryLines.join('\n');
    expect(joined).toContain('超出 2 页');
    expect(joined).toContain('01. 图论与网络流');
    expect(joined).toContain('01-graph/dinic');
  });

  it('allows overflow preview when --allow-overflow is set', () => {
    const res = evaluatePageBudget({
      pageCount: 28,
      maxPages: 25,
      categoryPages: sampleCategories,
      topTemplates: sampleTop,
      allowOverflow: true,
    });
    expect(res.ok).toBe(false);
    expect(res.blocked).toBe(false);
    expect(res.overflowPages).toBe(3);
  });
});
