import type { PagesFunction, TrdEnv } from './_types';
import { jsonResponse, verifyPasscodeConstantTime } from './_utils';

export const onRequestPost: PagesFunction<TrdEnv> = async ({ request, env }) => {
  const expected = env.TRD_PASSCODE?.trim();
  if (!expected) {
    return jsonResponse({ ok: false, error: '服务端尚未配置 TRD_PASSCODE' }, 503);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: '请求体必须为合法 JSON' }, 400);
  }

  const passcode =
    body && typeof body === 'object' && typeof (body as Record<string, unknown>).passcode === 'string'
      ? ((body as Record<string, unknown>).passcode as string)
      : '';

  if (!passcode) {
    return jsonResponse({ ok: false, error: '请输入队内口令' }, 401);
  }

  const ok = await verifyPasscodeConstantTime(passcode, expected);
  if (!ok) {
    return jsonResponse({ ok: false, error: '口令错误，请重试' }, 401);
  }

  return jsonResponse({ ok: true }, 200, { 'Cache-Control': 'no-store' });
};
