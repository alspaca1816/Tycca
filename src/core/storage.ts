export const PREFS_KEY = 'devToolbox.prefs.v1';
export const LEGACY_KEY = 'devToolbox.tool';
export const DEFAULT_TOOL_ID = 'json';

export type SqlDialect = 'mysql' | 'postgresql' | 'sqlite' | 'tsql';
export type SqlIndent = '2' | '4' | 'tab';
export type CronDialect = 'standard-5' | 'extended-6' | 'quartz-7';
export type DiffView = 'split' | 'unified';

export interface UiPreferences {
  activeTool: string;
  sqlDialect: SqlDialect;
  sqlIndent: SqlIndent;
  cronDialect: CronDialect;
  diffView: DiffView;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const DEFAULT_PREFERENCES: Readonly<UiPreferences> = Object.freeze({
  activeTool: DEFAULT_TOOL_ID,
  sqlDialect: 'mysql',
  sqlIndent: '2',
  cronDialect: 'standard-5',
  diffView: 'split',
});

const SQL_DIALECTS: readonly SqlDialect[] = ['mysql', 'postgresql', 'sqlite', 'tsql'];
const SQL_INDENTS: readonly SqlIndent[] = ['2', '4', 'tab'];
const CRON_DIALECTS: readonly CronDialect[] = ['standard-5', 'extended-6', 'quartz-7'];
const DIFF_VIEWS: readonly DiffView[] = ['split', 'unified'];

function createDefaultPreferences(): UiPreferences {
  return { ...DEFAULT_PREFERENCES };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isOneOf<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value);
}

/**
 * Returns a schema-valid object containing only the five allowlisted UI
 * preference fields. Unknown keys, invalid values, and non-object payloads
 * are discarded. This function never reads or writes browser storage.
 */
export function sanitizePreferences(value: unknown, validToolIds: Iterable<string>): UiPreferences {
  const registered = validToolIds instanceof Set
    ? validToolIds as ReadonlySet<string>
    : new Set(validToolIds);
  const record = isRecord(value) ? value : {};

  return {
    activeTool: typeof record.activeTool === 'string' && registered.has(record.activeTool)
      ? record.activeTool
      : DEFAULT_TOOL_ID,
    sqlDialect: isOneOf(record.sqlDialect, SQL_DIALECTS) ? record.sqlDialect : DEFAULT_PREFERENCES.sqlDialect,
    sqlIndent: isOneOf(record.sqlIndent, SQL_INDENTS) ? record.sqlIndent : DEFAULT_PREFERENCES.sqlIndent,
    cronDialect: isOneOf(record.cronDialect, CRON_DIALECTS) ? record.cronDialect : DEFAULT_PREFERENCES.cronDialect,
    diffView: isOneOf(record.diffView, DIFF_VIEWS) ? record.diffView : DEFAULT_PREFERENCES.diffView,
  };
}

function resolveStorage(): StorageLike | null {
  try {
    const candidate = (globalThis as { localStorage?: StorageLike }).localStorage;
    return candidate ?? null;
  } catch {
    return null;
  }
}

function readItem(storage: StorageLike, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function removeItem(storage: StorageLike, key: string): void {
  try {
    storage.removeItem(key);
  } catch {
    // A restricted storage context must never crash the application.
  }
}

function writePreferences(
  preferences: UiPreferences,
  validToolIds: Iterable<string>,
  storage: StorageLike,
): boolean {
  try {
    const sanitized = sanitizePreferences(preferences, validToolIds);
    storage.setItem(PREFS_KEY, JSON.stringify(sanitized));
    return true;
  } catch {
    return false;
  }
}

/**
 * Loads and validates `devToolbox.prefs.v1`. A legacy `devToolbox.tool` value
 * is migrated on first read; the legacy key is removed only after the new
 * preferences object has been written successfully. No tool input or output
 * can pass through this API because the schema is fixed.
 */
export function loadPreferences(
  validToolIds: Iterable<string>,
  storage: StorageLike | null = resolveStorage(),
): UiPreferences {
  const preferences = createDefaultPreferences();
  if (!storage) return preferences;

  const validIds = new Set(validToolIds);
  const rawPreferences = readItem(storage, PREFS_KEY);
  let shouldWrite = false;

  if (rawPreferences !== null) {
    try {
      const parsed: unknown = JSON.parse(rawPreferences);
      const sanitized = sanitizePreferences(parsed, validIds);
      Object.assign(preferences, sanitized);
      shouldWrite = !isRecord(parsed) || JSON.stringify(parsed) !== JSON.stringify(sanitized);
    } catch {
      Object.assign(preferences, createDefaultPreferences());
      shouldWrite = true;
    }
  }

  const legacyValue = readItem(storage, LEGACY_KEY);
  if (legacyValue !== null) {
    preferences.activeTool = validIds.has(legacyValue) ? legacyValue : DEFAULT_TOOL_ID;
    shouldWrite = true;

    if (writePreferences(preferences, validIds, storage)) {
      removeItem(storage, LEGACY_KEY);
    }
  } else if (shouldWrite) {
    writePreferences(preferences, validIds, storage);
  }

  return preferences;
}

/**
 * Persists only the allowlisted UI preference fields. Returns `false` when
 * storage is unavailable or the write fails; callers must keep working with
 * in-memory state in that case.
 */
export function savePreferences(
  preferences: UiPreferences,
  validToolIds: Iterable<string>,
  storage: StorageLike | null = resolveStorage(),
): boolean {
  if (!storage) return false;
  return writePreferences(preferences, validToolIds, storage);
}
