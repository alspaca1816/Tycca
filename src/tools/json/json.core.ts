export type JsonMode = 'format' | 'minify' | 'validate';

export type JsonResult =
  | { ok: true; value: string }
  | { ok: false; error: string };

export function processJson(input: string, mode: JsonMode): JsonResult {
  const raw = input.trim();
  if (!raw) {
    return { ok: false, error: 'Paste some JSON first.' };
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    const value = mode === 'minify'
      ? String(JSON.stringify(parsed))
      : String(JSON.stringify(parsed, null, 2));
    return { ok: true, value };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const match = /position (\d+)/.exec(message);
    let positionContext = '';
    if (match) {
      const position = Number.parseInt(match[1] as string, 10);
      const start = Math.max(0, position - 20);
      const snippet = raw.slice(start, position + 20).replace(/\n/g, ' ');
      positionContext = `  (near: …${snippet}…)`;
    }
    return { ok: false, error: `✗ Invalid JSON: ${message}${positionContext}` };
  }
}
