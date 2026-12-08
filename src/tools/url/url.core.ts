export type UrlMode = 'encode' | 'decode';

export type UrlResult =
  | { ok: true; value: string }
  | { ok: false; error: string };

export function processUrl(input: string, mode: UrlMode): UrlResult {
  if (!input.trim()) {
    return { ok: false, error: 'Type something first.' };
  }

  try {
    const value = mode === 'encode'
      ? encodeURIComponent(input)
      : decodeURIComponent(input.replace(/\+/g, '%20'));
    return { ok: true, value };
  } catch {
    return { ok: false, error: '✗ Not a valid encoded string.' };
  }
}
