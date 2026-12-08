import { describe, expect, it } from 'vitest';

import {
  DEFAULT_PREFERENCES,
  LEGACY_KEY,
  PREFS_KEY,
  loadPreferences,
  sanitizePreferences,
  savePreferences,
  type StorageLike,
  type UiPreferences,
} from '../../src/core/storage';

const TOOL_IDS = ['json', 'base64', 'url', 'hash', 'uuid', 'ts', 'case'] as const;

class MemoryStorage implements StorageLike {
  readonly values = new Map<string, string>();
  readonly writes: string[] = [];
  failSet = false;
  failGet = false;
  failRemove = false;

  getItem(key: string): string | null {
    if (this.failGet) throw new Error('storage blocked');
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    if (this.failSet) throw new Error('quota exceeded');
    this.writes.push(key);
    this.values.set(key, value);
  }

  removeItem(key: string): void {
    if (this.failRemove) throw new Error('storage blocked');
    this.values.delete(key);
  }

  keys(): string[] {
    return [...this.values.keys()];
  }
}

function storedPreferences(storage: MemoryStorage): Record<string, unknown> {
  const raw = storage.getItem(PREFS_KEY);
  expect(raw).not.toBeNull();
  return JSON.parse(raw as string) as Record<string, unknown>;
}

describe('storage schema and defaults', () => {
  it('returns the documented defaults when no storage exists', () => {
    expect(loadPreferences(TOOL_IDS, null)).toEqual(DEFAULT_PREFERENCES);
    expect(savePreferences(DEFAULT_PREFERENCES, TOOL_IDS, null)).toBe(false);
  });

  it('returns defaults without writing when storage is empty', () => {
    const storage = new MemoryStorage();
    expect(loadPreferences(TOOL_IDS, storage)).toEqual(DEFAULT_PREFERENCES);
    expect(storage.keys()).toEqual([]);
  });

  it('drops unknown keys and invalid values while retaining valid fields', () => {
    const storage = new MemoryStorage();
    storage.setItem(PREFS_KEY, JSON.stringify({
      activeTool: 'hash',
      sqlDialect: 'oracle',
      sqlIndent: '8',
      cronDialect: 'quartz-7',
      diffView: 'inline',
      secretInput: 'do-not-keep',
    }));

    const preferences = loadPreferences(TOOL_IDS, storage);
    expect(preferences).toEqual({
      activeTool: 'hash',
      sqlDialect: 'mysql',
      sqlIndent: '2',
      cronDialect: 'quartz-7',
      diffView: 'split',
    });
    expect(storedPreferences(storage)).toEqual(preferences);
    expect(storage.keys()).toEqual([PREFS_KEY]);
  });

  it('sanitizes direct payloads with both array and Set registries', () => {
    const payload = { activeTool: 'uuid', sqlDialect: 'sqlite', extra: true };
    expect(sanitizePreferences(payload, TOOL_IDS)).toMatchObject({
      activeTool: 'uuid',
      sqlDialect: 'sqlite',
    });
    expect(sanitizePreferences(payload, new Set(TOOL_IDS))).toMatchObject({
      activeTool: 'uuid',
      sqlDialect: 'sqlite',
    });
  });

  it('falls back to json for unregistered active tools and non-object payloads', () => {
    expect(sanitizePreferences({ activeTool: 'not-a-tool' }, TOOL_IDS).activeTool).toBe('json');
    expect(sanitizePreferences([], TOOL_IDS)).toEqual(DEFAULT_PREFERENCES);
    expect(sanitizePreferences('nope', TOOL_IDS)).toEqual(DEFAULT_PREFERENCES);
    expect(sanitizePreferences(null, TOOL_IDS)).toEqual(DEFAULT_PREFERENCES);
  });

  it('resets corrupt JSON to defaults and heals the stored object', () => {
    const storage = new MemoryStorage();
    storage.setItem(PREFS_KEY, '{"activeTool":');
    expect(loadPreferences(TOOL_IDS, storage)).toEqual(DEFAULT_PREFERENCES);
    expect(storedPreferences(storage)).toEqual(DEFAULT_PREFERENCES);
  });

  it('treats a non-object JSON payload as corrupt preferences data', () => {
    const storage = new MemoryStorage();
    storage.setItem(PREFS_KEY, '["hash"]');
    expect(loadPreferences(TOOL_IDS, storage)).toEqual(DEFAULT_PREFERENCES);
    expect(storedPreferences(storage)).toEqual(DEFAULT_PREFERENCES);
  });

  it('survives blocked reads without throwing or writing', () => {
    const storage = new MemoryStorage();
    storage.failGet = true;
    expect(loadPreferences(TOOL_IDS, storage)).toEqual(DEFAULT_PREFERENCES);
    expect(storage.writes).toEqual([]);
  });
});

describe('legacy devToolbox.tool migration', () => {
  it('migrates a registered legacy tool into prefs.v1 and removes the legacy key', () => {
    const storage = new MemoryStorage();
    storage.setItem(LEGACY_KEY, 'uuid');

    const preferences = loadPreferences(TOOL_IDS, storage);
    expect(preferences.activeTool).toBe('uuid');
    expect(storedPreferences(storage).activeTool).toBe('uuid');
    expect(storage.getItem(LEGACY_KEY)).toBeNull();
    expect(storage.keys()).toEqual([PREFS_KEY]);
  });

  it('falls back to json for invalid or unregistered legacy values and still removes the key', () => {
    for (const legacyValue of ['not-a-tool', 'JSON', '', ' json ']) {
      const storage = new MemoryStorage();
      storage.setItem(LEGACY_KEY, legacyValue);

      expect(loadPreferences(TOOL_IDS, storage).activeTool).toBe('json');
      expect(storedPreferences(storage).activeTool).toBe('json');
      expect(storage.getItem(LEGACY_KEY)).toBeNull();
    }
  });

  it('keeps the legacy key when writing prefs.v1 fails', () => {
    const storage = new MemoryStorage();
    storage.setItem(LEGACY_KEY, 'uuid');
    storage.failSet = true;

    const preferences = loadPreferences(TOOL_IDS, storage);
    expect(preferences.activeTool).toBe('uuid');
    expect(storage.getItem(PREFS_KEY)).toBeNull();
    expect(storage.getItem(LEGACY_KEY)).toBe('uuid');
  });

  it('keeps working if removing the legacy key fails after a successful write', () => {
    const storage = new MemoryStorage();
    storage.setItem(LEGACY_KEY, 'hash');
    storage.failRemove = true;

    expect(loadPreferences(TOOL_IDS, storage).activeTool).toBe('hash');
    expect(storedPreferences(storage).activeTool).toBe('hash');
    expect(storage.getItem(LEGACY_KEY)).toBe('hash');
  });

  it('lets the legacy value win over an existing prefs.v1 value on first read', () => {
    const storage = new MemoryStorage();
    storage.setItem(PREFS_KEY, JSON.stringify({ ...DEFAULT_PREFERENCES, activeTool: 'hash' }));
    storage.setItem(LEGACY_KEY, 'base64');

    expect(loadPreferences(TOOL_IDS, storage).activeTool).toBe('base64');
    expect(storedPreferences(storage).activeTool).toBe('base64');
    expect(storage.getItem(LEGACY_KEY)).toBeNull();
  });

  it('migrates even when prefs.v1 was corrupt', () => {
    const storage = new MemoryStorage();
    storage.setItem(PREFS_KEY, 'not-json');
    storage.setItem(LEGACY_KEY, 'ts');

    expect(loadPreferences(TOOL_IDS, storage).activeTool).toBe('ts');
    expect(storedPreferences(storage).activeTool).toBe('ts');
    expect(storage.getItem(LEGACY_KEY)).toBeNull();
  });
});

describe('preference persistence privacy', () => {
  it('writes only the five allowlisted preference fields', () => {
    const storage = new MemoryStorage();
    const payload = {
      ...DEFAULT_PREFERENCES,
      activeTool: 'case',
      userInput: 'SECRET-INPUT',
      jwt: 'header.payload.signature',
    } as UiPreferences;

    expect(savePreferences(payload, TOOL_IDS, storage)).toBe(true);
    const persisted = storedPreferences(storage);
    expect(Object.keys(persisted).sort()).toEqual([
      'activeTool',
      'cronDialect',
      'diffView',
      'sqlDialect',
      'sqlIndent',
    ]);
    expect(JSON.stringify(persisted)).not.toContain('SECRET-INPUT');
    expect(JSON.stringify(persisted)).not.toContain('header.payload.signature');
  });

  it('rejects invalid active tools even if a caller passes one directly', () => {
    const storage = new MemoryStorage();
    const payload = { ...DEFAULT_PREFERENCES, activeTool: 'unknown-tool' };
    expect(savePreferences(payload, TOOL_IDS, storage)).toBe(true);
    expect(storedPreferences(storage).activeTool).toBe('json');
  });

  it('returns false and leaves storage untouched when the write fails', () => {
    const storage = new MemoryStorage();
    storage.failSet = true;
    expect(savePreferences({ ...DEFAULT_PREFERENCES, activeTool: 'url' }, TOOL_IDS, storage)).toBe(false);
    expect(storage.keys()).toEqual([]);
  });
});
