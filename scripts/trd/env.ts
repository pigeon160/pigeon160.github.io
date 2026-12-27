import { fs, nodeProcess, path, spawnSync } from './_node.ts';

export interface TrdLocalEnv {
  repo: string;
  token: string;
}

/**
 * Minimal .env / .dev.vars parser supporting comments, blank lines,
 * optional `export ` prefix, and single/double-quoted values.
 */
export function parseDotEnv(raw: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const originalLine of raw.replace(/\r\n/g, '\n').split('\n')) {
    const line = originalLine.trim();
    if (!line || line.startsWith('#')) continue;
    const withoutExport = line.startsWith('export ') ? line.slice(7).trim() : line;
    const eqIdx = withoutExport.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = withoutExport.slice(0, eqIdx).trim();
    let value = withoutExport.slice(eqIdx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key) result[key] = value;
  }
  return result;
}

function readEnvFile(filePath: string): Record<string, string> {
  if (!fs.existsSync(filePath)) return {};
  return parseDotEnv(fs.readFileSync(filePath, 'utf8'));
}

function tryGhAuthToken(): string {
  const res = spawnSync('gh', ['auth', 'token'], {
    encoding: 'utf8',
    timeout: 5000,
    stdio: 'pipe',
  });
  if (res.error || res.status !== 0) return '';
  return (res.stdout || '').trim();
}

/**
 * Loads TRD_QUEUE_REPO and TRD_GITHUB_TOKEN with precedence:
 * process.env > .env.trd.local > .dev.vars
 * Falls back to `gh auth token` when TRD_GITHUB_TOKEN is unset.
 */
export function loadTrdEnv(cwd = nodeProcess.cwd()): TrdLocalEnv {
  const devVars = readEnvFile(path.join(cwd, '.dev.vars'));
  const trdLocal = readEnvFile(path.join(cwd, '.env.trd.local'));

  const repo = (
    nodeProcess.env.TRD_QUEUE_REPO ??
    trdLocal.TRD_QUEUE_REPO ??
    devVars.TRD_QUEUE_REPO ??
    ''
  ).trim();

  let token = (
    nodeProcess.env.TRD_GITHUB_TOKEN ??
    trdLocal.TRD_GITHUB_TOKEN ??
    devVars.TRD_GITHUB_TOKEN ??
    ''
  ).trim();

  if (!token) {
    token = tryGhAuthToken();
  }

  if (!repo || !repo.includes('/')) {
    throw new Error(
      '缺少或非法的 TRD_QUEUE_REPO（格式应为 owner/repo）。请在 .env.trd.local 或 .dev.vars 中配置，参考 .env.trd.example。',
    );
  }
  if (!token) {
    throw new Error(
      '缺少 TRD_GITHUB_TOKEN，且 `gh auth token` 未获取到可用登录态。请在 .env.trd.local 中填写最小权限 PAT（仅需目标私有仓库 Issues: Read and write），或先执行 `gh auth login`。',
    );
  }

  return { repo, token };
}
