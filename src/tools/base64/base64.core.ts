export type Base64Mode = 'encode' | 'decode';

export type Base64Result =
  | { ok: true; value: string }
  | { ok: false; error: string };

export function encodeBase64(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

export function decodeBase64(input: string): string {
  const binary = atob(input.trim().replace(/\s+/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new TextDecoder().decode(bytes);
}

export function processBase64(input: string, mode: Base64Mode): Base64Result {
  if (!input.trim()) {
    return { ok: false, error: 'Type something first.' };
  }

  try {
    return { ok: true, value: mode === 'encode' ? encodeBase64(input) : decodeBase64(input) };
  } catch (error) {
    if (mode === 'decode') {
      return { ok: false, error: '✗ Not valid base64.' };
    }
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, error: `✗ ${message}` };
  }
}
