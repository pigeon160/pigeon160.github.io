import { fs, os, path, spawnSync } from './_node.ts';
import type { TrdDecodedSubmission } from './codec.ts';

export interface CompileCheckOptions {
  gppBin?: string;
  timeoutMs?: number;
}

export interface CompileCheckResult {
  ok: boolean;
  hardErrors: string[];
  compileErrors: string[];
  compileWarnings: string[];
  injectedPrelude: boolean;
  rawOutput: string;
}

const DEFINE_INT_LL_RE = /^\s*#\s*define\s+int\s+long\s+long\b/m;
const HAS_INCLUDE_RE = /^\s*#\s*include\b/m;

function isValidHttpUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function sanitizeLineFileName(entryId: string): string {
  const cleaned = entryId.replace(/[^a-zA-Z0-9/_-]/g, '_');
  return `${cleaned}.cpp`;
}

function parseGppDiagnostics(stderr: string): {
  errors: string[];
  warnings: string[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];
  const lines = stderr.replace(/\r\n/g, '\n').split('\n');

  for (const line of lines) {
    if (!line.trim()) continue;
    if (/(?:^|:\s+)(?:fatal\s+)?error:/i.test(line)) {
      errors.push(line.trim());
    } else if (/(?:^|:\s+)warning:/i.test(line)) {
      warnings.push(line.trim());
    }
  }

  return { errors, warnings };
}

/**
 * Validates submission contracts (`acUrl`, non-empty code, banned macros)
 * and runs local `g++ -std=c++20 -O2 -Wall -Wextra -Wshadow -fsyntax-only`
 * for `kind === 'code'`.
 */
export function validateAndCompileSubmission(
  submission: Pick<TrdDecodedSubmission, 'id' | 'kind' | 'acUrl' | 'code'>,
  options: CompileCheckOptions = {},
): CompileCheckResult {
  const hardErrors: string[] = [];
  const compileErrors: string[] = [];
  const compileWarnings: string[] = [];
  let injectedPrelude = false;
  let rawOutput = '';

  const acUrl = submission.acUrl.trim();
  if (submission.kind === 'code') {
    if (!acUrl || !isValidHttpUrl(acUrl)) {
      hardErrors.push(
        `code 类板子必须填写合法的 http(s) AC 题目链接（当前值: "${acUrl || '空'}"）`,
      );
    }
  } else {
    if (acUrl && acUrl.toUpperCase() !== 'N/A' && !isValidHttpUrl(acUrl)) {
      hardErrors.push(
        `appendix 类 acUrl 仅允许留空、填 N/A 或合法 http(s) 链接（当前值: "${acUrl}"）`,
      );
    }
  }

  if (submission.code.trim().length === 0) {
    hardErrors.push('提交内容不能为空');
  }

  if (submission.kind === 'code' && DEFINE_INT_LL_RE.test(submission.code)) {
    hardErrors.push('违反队内禁令：严禁使用 `#define int long long`，请显式使用 `long long` / `int64_t`');
  }

  if (submission.kind === 'code' && submission.code.trim().length > 0) {
    const gppBin = options.gppBin ?? 'g++';
    const timeoutMs = options.timeoutMs ?? 10000;
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'trd-compile-'));
    const tempFile = path.join(tempDir, 'check.cpp');
    const virtualName = sanitizeLineFileName(submission.id);

    try {
      const normalizedCode = submission.code.replace(/\r\n/g, '\n');
      let sourceToCompile = normalizedCode;

      if (!HAS_INCLUDE_RE.test(normalizedCode)) {
        injectedPrelude = true;
        const prelude = [
          '#include <bits/stdc++.h>',
          'using namespace std;',
          'using ll = long long;',
          'using i64 = long long;',
          `#line 1 "${virtualName}"`,
          '',
        ].join('\n');
        sourceToCompile = `${prelude}${normalizedCode}`;
      } else {
        sourceToCompile = `#line 1 "${virtualName}"\n${normalizedCode}`;
      }

      fs.writeFileSync(tempFile, sourceToCompile, 'utf8');

      const res = spawnSync(
        gppBin,
        ['-std=c++20', '-O2', '-Wall', '-Wextra', '-Wshadow', '-fsyntax-only', tempFile],
        {
          encoding: 'utf8',
          timeout: timeoutMs,
          stdio: 'pipe',
        },
      );

      if (res.error) {
        if (res.error.code === 'ENOENT') {
          compileErrors.push(
            `未找到编译器 "${gppBin}"。在 Ubuntu/WSL 下请先安装：sudo apt update && sudo apt install -y g++`,
          );
        } else if (res.error.code === 'ETIMEDOUT' || res.signal === 'SIGTERM') {
          compileErrors.push(`g++ 编译校验超时（超过 ${timeoutMs}ms），请检查是否存在异常宏展开或递归包含`);
        } else {
          compileErrors.push(`调用 g++ 失败：${res.error.message}`);
        }
      } else {
        rawOutput = [res.stderr, res.stdout].filter(Boolean).join('\n').trim();
        const parsed = parseGppDiagnostics(res.stderr || '');
        compileWarnings.push(...parsed.warnings);
        if (res.status !== 0) {
          if (parsed.errors.length > 0) {
            compileErrors.push(...parsed.errors);
          } else {
            compileErrors.push(
              `g++ 退出码异常（exit ${res.status ?? 'unknown'}）：${rawOutput.slice(0, 300) || '无输出'}`,
            );
          }
        }
      }
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  }

  return {
    ok: hardErrors.length === 0 && compileErrors.length === 0,
    hardErrors,
    compileErrors,
    compileWarnings,
    injectedPrelude,
    rawOutput,
  };
}
