export type TimestampResult =
  | { ok: true; value: string }
  | { ok: false; error: string };

export function formatNow(date: Date): string {
  return `${Math.floor(date.getTime() / 1000)}  (s)   ·   ${date.getTime()}  (ms)   ·   ${date.toISOString()}`;
}

function isValidDate(date: Date): boolean {
  return !Number.isNaN(date.getTime());
}

export function convertTimestamp(input: string): TimestampResult {
  const raw = input.trim();
  if (!raw) {
    return { ok: false, error: 'Enter a timestamp or a date string.' };
  }

  if (/^\d+$/.test(raw)) {
    let milliseconds = Number.parseInt(raw, 10);
    if (Math.abs(milliseconds) < 100_000_000_000) {
      milliseconds *= 1000;
    }

    const date = new Date(milliseconds);
    if (!isValidDate(date)) {
      return { ok: false, error: '✗ Out of range.' };
    }

    return {
      ok: true,
      value:
        `ISO (UTC):  ${date.toISOString()}\n` +
        `Local:      ${date.toString()}\n` +
        `Unix s:     ${Math.floor(date.getTime() / 1000)}\n` +
        `Unix ms:    ${date.getTime()}`,
    };
  }

  const date = new Date(raw);
  if (!isValidDate(date)) {
    return { ok: false, error: "✗ Couldn't parse that as a date." };
  }

  return {
    ok: true,
    value:
      `Unix s:     ${Math.floor(date.getTime() / 1000)}\n` +
      `Unix ms:    ${date.getTime()}\n` +
      `ISO (UTC):  ${date.toISOString()}`,
  };
}
