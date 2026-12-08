import fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';

import { decodeBase64, encodeBase64, processBase64 } from '../../src/tools/base64/base64.core';
import { convertCases, splitWords } from '../../src/tools/case/case.core';
import { bytesToHex, digestText, type HashAlgorithm } from '../../src/tools/hash/hash.core';
import { processJson } from '../../src/tools/json/json.core';
import { convertTimestamp, formatNow } from '../../src/tools/ts/ts.core';
import { processUrl } from '../../src/tools/url/url.core';
import { generateUuidV4, generateUuids, uuidFromBytes } from '../../src/tools/uuid/uuid.core';

const unicodeFragments = fc.array(
  fc.constantFrom('a', 'Z', '0', ' ', 'é', '中', '🌍', '\n', '_', '-'),
  { maxLength: 24 },
).map((parts) => parts.join(''));

describe('json.core.ts', () => {
  it('formats, minifies, and validates JSON with the baseline output shape', () => {
    const source = '{"b":2,"a":1}';
    expect(processJson(source, 'format')).toEqual({
      ok: true,
      value: '{\n  "b": 2,\n  "a": 1\n}',
    });
    expect(processJson(source, 'minify')).toEqual({ ok: true, value: '{"b":2,"a":1}' });
    expect(processJson(source, 'validate')).toEqual({
      ok: true,
      value: '{\n  "b": 2,\n  "a": 1\n}',
    });
  });

  it('preserves Unicode values and JSON scalar roots', () => {
    expect(processJson('{"greeting":"héllo 🌍"}', 'minify')).toEqual({
      ok: true,
      value: '{"greeting":"héllo 🌍"}',
    });
    expect(processJson(' null ', 'format')).toEqual({ ok: true, value: 'null' });
  });

  it('rejects empty input with the baseline message', () => {
    expect(processJson('   \n', 'format')).toEqual({ ok: false, error: 'Paste some JSON first.' });
  });

  it('includes a position context snippet when V8 reports a position', () => {
    const result = processJson('{', 'format');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain('✗ Invalid JSON:');
      expect(result.error).toContain('position 1');
      expect(result.error).toContain('(near: …{…)');
    }
  });

  it('omits the snippet for parser errors without a position', () => {
    const result = processJson('not json', 'minify');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain('✗ Invalid JSON:');
      expect(result.error).not.toContain('(near:');
    }
  });

  it('handles non-Error parser failures defensively', () => {
    const parse = vi.spyOn(JSON, 'parse').mockImplementationOnce(() => {
      throw 'plain parse failure';
    });
    try {
      expect(processJson('x', 'format')).toEqual({
        ok: false,
        error: '✗ Invalid JSON: plain parse failure',
      });
    } finally {
      parse.mockRestore();
    }
  });
});

describe('base64.core.ts', () => {
  it('encodes and decodes ASCII', () => {
    expect(encodeBase64('hello')).toBe('aGVsbG8=');
    expect(decodeBase64('aGVsbG8=')).toBe('hello');
  });

  it('is Unicode-safe in both directions', () => {
    const source = 'héllo 🌍 — 日本語';
    const encoded = encodeBase64(source);
    expect(encoded).not.toContain(source);
    expect(decodeBase64(encoded)).toBe(source);
  });

  it('ignores whitespace while decoding', () => {
    expect(decodeBase64('aGVs bG8=\n')).toBe('hello');
  });

  it('reports empty and invalid input with baseline messages', () => {
    expect(processBase64('  ', 'encode')).toEqual({ ok: false, error: 'Type something first.' });
    expect(processBase64('@@@', 'decode')).toEqual({ ok: false, error: '✗ Not valid base64.' });
  });

  it('surfaces encoder failures for both Error and non-Error throws', () => {
    vi.stubGlobal('btoa', () => {
      throw new Error('encode failed');
    });
    try {
      expect(processBase64('abc', 'encode')).toEqual({ ok: false, error: '✗ encode failed' });
    } finally {
      vi.unstubAllGlobals();
    }

    vi.stubGlobal('btoa', () => {
      throw 'plain encode failure';
    });
    try {
      expect(processBase64('abc', 'encode')).toEqual({
        ok: false,
        error: '✗ plain encode failure',
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('round-trips arbitrary Unicode-safe strings', () => {
    fc.assert(
      fc.property(unicodeFragments, (source) => {
        expect(decodeBase64(encodeBase64(source))).toBe(source);
      }),
    );
  });
});

describe('url.core.ts', () => {
  it('encodes and decodes with encodeURIComponent semantics', () => {
    const source = 'https://example.com/a b?q=hello world&x=1';
    expect(processUrl(source, 'encode')).toEqual({
      ok: true,
      value: encodeURIComponent(source),
    });
    expect(processUrl('hello+world%21', 'decode')).toEqual({ ok: true, value: 'hello world!' });
  });

  it('preserves a literal encoded plus while decoding form-style plus as a space', () => {
    expect(processUrl('a%2Bb+c', 'decode')).toEqual({ ok: true, value: 'a+b c' });
  });

  it('reports empty and malformed input with baseline messages', () => {
    expect(processUrl(' \t ', 'encode')).toEqual({ ok: false, error: 'Type something first.' });
    expect(processUrl('%E0%A4%A', 'decode')).toEqual({
      ok: false,
      error: '✗ Not a valid encoded string.',
    });
  });

  it('round-trips non-empty Unicode-safe strings', () => {
    fc.assert(
      fc.property(unicodeFragments.filter((source) => source.trim().length > 0), (source) => {
        const encoded = processUrl(source, 'encode');
        expect(encoded.ok).toBe(true);
        if (encoded.ok) {
          expect(processUrl(encoded.value, 'decode')).toEqual({ ok: true, value: source });
        }
      }),
    );
  });
});

describe('hash.core.ts', () => {
  it('produces the known SHA-256 hex digest for "abc"', async () => {
    await expect(digestText('abc', 'SHA-256')).resolves.toEqual({
      ok: true,
      value: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    });
  });

  it('produces hex output of the correct length for every offered algorithm', async () => {
    const lengths: Record<HashAlgorithm, number> = {
      'SHA-1': 40,
      'SHA-256': 64,
      'SHA-384': 96,
      'SHA-512': 128,
    };

    for (const [algorithm, length] of Object.entries(lengths) as [HashAlgorithm, number][]) {
      const result = await digestText('héllo 🌍', algorithm);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toMatch(/^[0-9a-f]+$/);
        expect(result.value).toHaveLength(length);
      }
    }
  });

  it('converts bytes to lowercase hexadecimal', () => {
    expect(bytesToHex(new Uint8Array([0, 15, 16, 255]).buffer)).toBe('000f10ff');
  });

  it('rejects empty input but hashes whitespace, matching the baseline', async () => {
    await expect(digestText('', 'SHA-256')).resolves.toEqual({
      ok: false,
      error: 'Type something first.',
    });
    const whitespace = await digestText(' ', 'SHA-256');
    expect(whitespace.ok).toBe(true);
  });

  it('reports unavailable Web Crypto', async () => {
    vi.stubGlobal('crypto', undefined);
    try {
      const result = await digestText('abc', 'SHA-256');
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toContain('Web Crypto unavailable');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('surfaces digest rejections without throwing', async () => {
    const failing = {
      digest: async () => {
        throw new Error('boom');
      },
    } as unknown as SubtleCrypto;
    await expect(digestText('abc', 'SHA-256', failing)).resolves.toEqual({
      ok: false,
      error: '✗ boom',
    });
  });

  it('handles non-Error digest rejections defensively', async () => {
    const failing = {
      digest: async () => {
        throw 'plain digest failure';
      },
    } as unknown as SubtleCrypto;
    await expect(digestText('abc', 'SHA-256', failing)).resolves.toEqual({
      ok: false,
      error: '✗ plain digest failure',
    });
  });
});

describe('uuid.core.ts', () => {
  it('builds a canonical v4 UUID and sets the version and variant bits', () => {
    expect(uuidFromBytes(new Uint8Array(16))).toBe('00000000-0000-4000-8000-000000000000');
    expect(uuidFromBytes(new Uint8Array(16).fill(0xff))).toBe('ffffffff-ffff-4fff-bfff-ffffffffffff');
  });

  it('generates RFC 4122 version 4 UUIDs', () => {
    const pattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    const values = generateUuids(64);
    expect(values).toHaveLength(64);
    for (const value of values) expect(value).toMatch(pattern);
    expect(new Set(values).size).toBe(values.length);
  });

  it('uses the randomUUID fast path and the getRandomValues fallback', () => {
    expect(generateUuidV4({ randomUUID: () => 'fixed-uuid' })).toBe('fixed-uuid');
    expect(generateUuidV4({
      getRandomValues: (bytes) => {
        for (let index = 0; index < bytes.length; index += 1) bytes[index] = index;
        return bytes;
      },
    })).toBe('00010203-0405-4607-8809-0a0b0c0d0e0f');
  });

  it('rejects invalid byte lengths and unavailable crypto', () => {
    expect(() => uuidFromBytes(new Uint8Array(15))).toThrow('exactly 16 random bytes');
    expect(() => generateUuidV4({})).toThrow('Web Crypto unavailable');
  });
});

describe('ts.core.ts', () => {
  it('formats the live clock exactly like the baseline', () => {
    const date = new Date(Date.UTC(2026, 10, 29, 14, 0, 0, 0));
    expect(formatNow(date)).toBe(
      `${Math.floor(date.getTime() / 1000)}  (s)   ·   ${date.getTime()}  (ms)   ·   ${date.toISOString()}`,
    );
  });

  it('auto-detects Unix seconds and returns the baseline four-line breakdown', () => {
    const result = convertTimestamp('1732900000');
    const date = new Date(1_732_900_000_000);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toContain(`ISO (UTC):  ${date.toISOString()}`);
      expect(result.value).toContain(`Local:      ${date.toString()}`);
      expect(result.value).toContain(`Unix s:     ${Math.floor(date.getTime() / 1000)}`);
      expect(result.value).toContain(`Unix ms:    ${date.getTime()}`);
    }
  });

  it('auto-detects Unix milliseconds at and above the 1e11 boundary', () => {
    const below = convertTimestamp('99999999999');
    const atBoundary = convertTimestamp('100000000000');
    expect(below.ok && below.value).toContain('Unix ms:    99999999999000');
    expect(atBoundary.ok && atBoundary.value).toContain('Unix ms:    100000000000');
  });

  it('parses date strings with the baseline three-line breakdown', () => {
    const date = new Date('2026-11-29T14:00:00Z');
    const result = convertTimestamp('2026-11-29T14:00:00Z');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toContain(`Unix s:     ${Math.floor(date.getTime() / 1000)}`);
      expect(result.value).toContain(`Unix ms:    ${date.getTime()}`);
      expect(result.value).toContain(`ISO (UTC):  ${date.toISOString()}`);
      expect(result.value).not.toContain('Local:');
    }
  });

  it('reports empty, out-of-range, and unparseable inputs', () => {
    expect(convertTimestamp('  ')).toEqual({
      ok: false,
      error: 'Enter a timestamp or a date string.',
    });
    expect(convertTimestamp('999999999999999999999')).toEqual({
      ok: false,
      error: '✗ Out of range.',
    });
    expect(convertTimestamp('not-a-date')).toEqual({
      ok: false,
      error: "✗ Couldn't parse that as a date.",
    });
  });
});

describe('case.core.ts', () => {
  it('performs all eight casing conversions', () => {
    const values = convertCases('some text or camelCaseInput');
    expect(values).toEqual([
      { name: 'camelCase', value: 'someTextOrCamelCaseInput' },
      { name: 'PascalCase', value: 'SomeTextOrCamelCaseInput' },
      { name: 'snake_case', value: 'some_text_or_camel_case_input' },
      { name: 'kebab-case', value: 'some-text-or-camel-case-input' },
      { name: 'CONSTANT_CASE', value: 'SOME_TEXT_OR_CAMEL_CASE_INPUT' },
      { name: 'Title Case', value: 'Some Text Or Camel Case Input' },
      { name: 'UPPER CASE', value: 'SOME TEXT OR CAMEL CASE INPUT' },
      { name: 'lower case', value: 'some text or camel case input' },
    ]);
  });

  it('splits acronyms and mixed separators like the baseline', () => {
    expect(splitWords('XMLHttpRequest')).toEqual(['XML', 'Http', 'Request']);
    expect(splitWords('hello_world-test  again')).toEqual(['hello', 'world', 'test', 'again']);
    expect(convertCases('XMLHttpRequest')[2]).toEqual({
      name: 'snake_case',
      value: 'xml_http_request',
    });
  });

  it('renders an em dash for every empty conversion', () => {
    const values = convertCases('   ');
    expect(values).toHaveLength(8);
    expect(values.every((item) => item.value === '—')).toBe(true);
  });
});
