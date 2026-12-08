export type HashAlgorithm = 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512';

export type HashResult =
  | { ok: true; value: string }
  | { ok: false; error: string };

export const HASH_ALGORITHMS: readonly { value: HashAlgorithm; label: string }[] = [
  { value: 'SHA-256', label: 'sha256' },
  { value: 'SHA-1', label: 'sha1' },
  { value: 'SHA-384', label: 'sha384' },
  { value: 'SHA-512', label: 'sha512' },
];

export function bytesToHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function resolveSubtleCrypto(): SubtleCrypto | undefined {
  try {
    return globalThis.crypto?.subtle;
  } catch {
    return undefined;
  }
}

export async function digestText(
  input: string,
  algorithm: HashAlgorithm,
  subtle: SubtleCrypto | undefined = resolveSubtleCrypto(),
): Promise<HashResult> {
  if (!input) {
    return { ok: false, error: 'Type something first.' };
  }
  if (!subtle) {
    return {
      ok: false,
      error: '✗ Web Crypto unavailable (needs a secure context — open this file directly in a browser).',
    };
  }

  try {
    const digest = await subtle.digest(algorithm, new TextEncoder().encode(input));
    return { ok: true, value: bytesToHex(digest) };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, error: `✗ ${message}` };
  }
}
