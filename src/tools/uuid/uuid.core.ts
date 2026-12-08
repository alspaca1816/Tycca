export interface UuidCrypto {
  randomUUID?: () => string;
  getRandomValues?: (bytes: Uint8Array) => Uint8Array;
}

function resolveCrypto(): UuidCrypto | undefined {
  try {
    return globalThis.crypto as UuidCrypto | undefined;
  } catch {
    return undefined;
  }
}

export function uuidFromBytes(bytes: Uint8Array): string {
  if (bytes.length !== 16) {
    throw new Error('A UUID requires exactly 16 random bytes.');
  }

  const normalized = new Uint8Array(bytes);
  normalized[6] = (normalized[6] & 0x0f) | 0x40;
  normalized[8] = (normalized[8] & 0x3f) | 0x80;

  const hex = Array.from(normalized, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function generateUuidV4(cryptoApi: UuidCrypto | undefined = resolveCrypto()): string {
  if (cryptoApi?.randomUUID) {
    return cryptoApi.randomUUID();
  }
  if (!cryptoApi?.getRandomValues) {
    throw new Error('Web Crypto unavailable: cannot generate a UUID.');
  }
  return uuidFromBytes(cryptoApi.getRandomValues(new Uint8Array(16)));
}

export function generateUuids(count: number): string[] {
  return Array.from({ length: count }, () => generateUuidV4());
}
