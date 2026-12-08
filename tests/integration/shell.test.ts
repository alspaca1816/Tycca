// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createClipboard } from '../../src/core/clipboard';
import { PREFS_KEY } from '../../src/core/storage';
import {
  createToolRegistry,
  isFormControl,
  type ToolDefinition,
} from '../../src/core/tool-registry';
import { mountApp, type AppHandle } from '../../src/main';
import terminalCss from '../../src/styles/terminal.css?raw';

const sourceModules = import.meta.glob('../../src/**/*.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const TOOL_ORDER = ['json', 'base64', 'url', 'hash', 'uuid', 'ts', 'case'] as const;

let root: HTMLElement;
let app: AppHandle | undefined;

function mount(): AppHandle {
  app = mountApp(root);
  return app;
}

function panel(toolId: string): HTMLElement {
  return document.getElementById(`panel-${toolId}`) as HTMLElement;
}

function navButton(toolId: string): HTMLButtonElement {
  return document.querySelector(`#nav button[data-tool="${toolId}"]`) as HTMLButtonElement;
}

function activeTool(): string | null {
  return document.querySelector('#nav button.active')?.getAttribute('data-tool') ?? null;
}

function press(key: string, options: KeyboardEventInit = {}): void {
  document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...options }));
}

function storedPreferences(): Record<string, unknown> {
  const raw = localStorage.getItem(PREFS_KEY);
  expect(raw).not.toBeNull();
  return JSON.parse(raw as string) as Record<string, unknown>;
}

function buttonByText(toolId: string, label: string): HTMLButtonElement {
  const button = Array.from(panel(toolId).querySelectorAll('button'))
    .find((item) => item.textContent?.trim() === label);
  expect(button, `${toolId} button "${label}"`).toBeDefined();
  return button as HTMLButtonElement;
}

function accessibleName(element: Element): string {
  const ariaLabel = element.getAttribute('aria-label')?.trim();
  if (ariaLabel) return ariaLabel;

  const labelledBy = element.getAttribute('aria-labelledby');
  if (labelledBy) {
    const text = labelledBy
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent ?? '')
      .join(' ')
      .trim();
    if (text) return text;
  }

  const id = element.getAttribute('id');
  if (id) {
    const label = Array.from(document.querySelectorAll('label')).find((item) => item.htmlFor === id);
    const text = label?.textContent?.trim();
    if (text) return text;
  }

  return (element.textContent ?? '').trim();
}

beforeEach(() => {
  document.body.innerHTML = '<div id="app"></div>';
  localStorage.clear();
  root = document.getElementById('app') as HTMLElement;
});

afterEach(() => {
  app?.destroy();
  app = undefined;
  localStorage.clear();
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, 'clipboard');
});

describe('application shell', () => {
  it('mounts the terminal chrome, semantic navigation, seven panels, and statusbar', () => {
    mount();

    expect(document.querySelector('.shell .term .chrome')).not.toBeNull();
    expect(document.querySelector('nav#nav')).not.toBeNull();
    expect(document.querySelector('main#workspace')).not.toBeNull();
    expect(document.querySelector('.statusbar')).not.toBeNull();
    expect(document.querySelectorAll('#nav button[data-tool]')).toHaveLength(7);
    expect(document.querySelectorAll('#workspace .panel')).toHaveLength(7);

    for (const toolId of TOOL_ORDER) {
      expect(panel(toolId)).not.toBeNull();
      expect(navButton(toolId).getAttribute('aria-controls')).toBe(`panel-${toolId}`);
      expect(panel(toolId).querySelector('.term-head')?.textContent).toContain(toolId === 'ts' ? 'time' : toolId === 'hash' ? 'sha' : toolId);
    }

    expect(activeTool()).toBe('json');
    expect(panel('json').hidden).toBe(false);
    expect(panel('base64').hidden).toBe(true);
  });

  it('switches tools by clicking navigation buttons and persists only activeTool', () => {
    mount();
    navButton('uuid').click();

    expect(activeTool()).toBe('uuid');
    expect(panel('uuid').hidden).toBe(false);
    expect(panel('json').hidden).toBe(true);
    expect(navButton('uuid').getAttribute('aria-current')).toBe('page');
    expect(navButton('json').hasAttribute('aria-current')).toBe(false);
    expect(storedPreferences()).toEqual({
      activeTool: 'uuid',
      sqlDialect: 'mysql',
      sqlIndent: '2',
      cronDialect: 'standard-5',
      diffView: 'split',
    });

    panel('json').querySelector('textarea')!.value = 'SECRET-JSON-INPUT';
    panel('base64').querySelector('textarea')!.value = 'SECRET-BASE64-INPUT';
    const persisted = localStorage.getItem(PREFS_KEY) as string;
    expect(persisted).not.toContain('SECRET-JSON-INPUT');
    expect(persisted).not.toContain('SECRET-BASE64-INPUT');
  });

  it('preserves in-memory inputs when switching away and back', () => {
    mount();
    const jsonInput = panel('json').querySelector('textarea') as HTMLTextAreaElement;
    jsonInput.value = '{"kept":true}';

    press('2');
    press('1');
    expect((panel('json').querySelector('textarea') as HTMLTextAreaElement).value).toBe('{"kept":true}');
  });

  it('executes a baseline operation from every mounted view', async () => {
    mount();

    const jsonInput = panel('json').querySelector('textarea') as HTMLTextAreaElement;
    jsonInput.value = '{"a":1}';
    buttonByText('json', 'format').click();
    expect(document.getElementById('jsonOut')?.textContent).toContain('"a": 1');

    const base64Input = panel('base64').querySelector('textarea') as HTMLTextAreaElement;
    base64Input.value = 'hello';
    buttonByText('base64', 'encode').click();
    expect(document.getElementById('b64Out')?.textContent).toBe('aGVsbG8=');

    const urlInput = panel('url').querySelector('textarea') as HTMLTextAreaElement;
    urlInput.value = 'hello+world';
    buttonByText('url', 'decode').click();
    expect(document.getElementById('urlOut')?.textContent).toBe('hello world');

    const hashInput = panel('hash').querySelector('textarea') as HTMLTextAreaElement;
    hashInput.value = 'abc';
    buttonByText('hash', 'compute').click();
    await vi.waitFor(() => {
      expect(document.getElementById('hashOut')?.textContent).toBe(
        'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
      );
    });

    buttonByText('uuid', 'generate 1').click();
    expect(document.querySelectorAll('#uuidList button')).toHaveLength(1);

    const tsInput = document.getElementById('tsIn') as HTMLInputElement;
    tsInput.value = '1732900000';
    buttonByText('ts', 'convert').click();
    expect(document.getElementById('tsOut')?.textContent).toContain('ISO (UTC):');

    const caseInput = document.getElementById('caseIn') as HTMLInputElement;
    caseInput.value = 'hello world';
    caseInput.dispatchEvent(new Event('input', { bubbles: true }));
    expect(panel('case').querySelector('code')?.textContent).toBe('helloWorld');
  });

  it('migrates devToolbox.tool before selecting the initial tool', () => {
    localStorage.setItem('devToolbox.tool', 'uuid');
    mount();

    expect(activeTool()).toBe('uuid');
    expect(storedPreferences().activeTool).toBe('uuid');
    expect(localStorage.getItem('devToolbox.tool')).toBeNull();
  });
});

describe('keyboard shortcuts', () => {
  it('switches tools with keys 1 through 7', () => {
    mount();
    for (let index = 0; index < TOOL_ORDER.length; index += 1) {
      press(String(index + 1));
      expect(activeTool()).toBe(TOOL_ORDER[index]);
      expect(storedPreferences().activeTool).toBe(TOOL_ORDER[index]);
    }
  });

  it('does not switch tools while a form control has focus', () => {
    mount();
    press('2');
    expect(activeTool()).toBe('base64');

    const base64Input = panel('base64').querySelector('textarea') as HTMLTextAreaElement;
    base64Input.focus();
    expect(document.activeElement).toBe(base64Input);

    press('5');
    expect(activeTool()).toBe('base64');

    base64Input.blur();
    press('5');
    expect(activeTool()).toBe('uuid');
  });

  it('cycles with [ and ] including wraparound', () => {
    mount();
    press(']');
    expect(activeTool()).toBe('base64');
    press(']');
    expect(activeTool()).toBe('url');
    press('[');
    expect(activeTool()).toBe('base64');
    press('[');
    expect(activeTool()).toBe('json');
    press('[');
    expect(activeTool()).toBe('case');
    press(']');
    expect(activeTool()).toBe('json');
  });

  it('ignores shortcut keys with Ctrl, Meta, or Shift modifiers', () => {
    mount();
    press('5', { ctrlKey: true });
    expect(activeTool()).toBe('json');
    press('5', { metaKey: true });
    expect(activeTool()).toBe('json');
    press('5', { shiftKey: true });
    expect(activeTool()).toBe('json');
  });

  it('pauses the timestamp interval while its panel is inactive', () => {
    vi.useFakeTimers();
    try {
      mount();
      press('6');
      const now = document.getElementById('tsNow') as HTMLElement;
      const initial = now.textContent;
      vi.advanceTimersByTime(1000);
      expect(now.textContent).not.toBe(initial);

      press('1');
      const paused = now.textContent;
      vi.advanceTimersByTime(5000);
      expect(now.textContent).toBe(paused);

      press('6');
      vi.advanceTimersByTime(1000);
      expect(now.textContent).not.toBe(paused);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('copy and toast feedback', () => {
  it('copies a tool result and shows the toast without persisting the result', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    mount();
    press('2');
    const input = panel('base64').querySelector('textarea') as HTMLTextAreaElement;
    input.value = 'hello';
    (panel('base64').querySelector('button.btn') as HTMLButtonElement).click();
    expect(document.getElementById('b64Out')?.textContent).toBe('aGVsbG8=');

    (panel('base64').querySelector('[aria-label="Copy base64 output"]') as HTMLButtonElement).click();
    await Promise.resolve();
    await Promise.resolve();

    expect(writeText).toHaveBeenCalledWith('aGVsbG8=');
    const toast = document.getElementById('toast') as HTMLElement;
    expect(toast.textContent).toBe('Copied ✓');
    expect(toast.classList.contains('show')).toBe(true);
    expect(localStorage.getItem(PREFS_KEY)).not.toContain('aGVsbG8=');
    expect(localStorage.getItem(PREFS_KEY)).not.toContain('hello');
  });

  it('falls back gracefully when the Clipboard API is absent or rejects', async () => {
    const toast = document.createElement('div');
    document.body.append(toast);

    const withoutApi = createClipboard(toast, { navigator: {} as Navigator, toastDuration: 5 });
    withoutApi.copy('fallback text');
    expect(toast.textContent).toBe('Copied ✓');
    withoutApi.copy('');
    expect(toast.textContent).toBe('Copied ✓');
    withoutApi.dispose();

    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
    });
    const rejecting = createClipboard(toast, { toastDuration: 5 });
    rejecting.copy('fallback text', 'Fallback ✓');
    await Promise.resolve();
    await Promise.resolve();
    expect(toast.textContent).toBe('Fallback ✓');
    rejecting.dispose();
    toast.remove();
  });

  it('generates UUIDs and copies one on click', () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });

    mount();
    press('5');
    (document.getElementById('uuid5') as HTMLButtonElement).click();
    const items = document.querySelectorAll<HTMLButtonElement>('#uuidList button');
    expect(items).toHaveLength(5);
    expect(items[0].textContent).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    items[0].click();
    expect(writeText).toHaveBeenCalledWith(items[0].textContent);
  });
});

describe('accessibility', () => {
  it('gives every interactive control a non-empty accessible name', () => {
    mount();
    press('5');
    (document.getElementById('uuid5') as HTMLButtonElement).click();

    const controls = Array.from(document.querySelectorAll<HTMLElement>(
      '#workspace button, #workspace input, #workspace textarea, #workspace select, #nav button',
    ));
    expect(controls.length).toBeGreaterThan(20);
    for (const control of controls) {
      expect(accessibleName(control), `${control.tagName}#${control.id || '(no id)'}`).not.toBe('');
    }
  });

  it('uses semantic navigation, live regions, and status/alert output roles', () => {
    mount();
    expect(document.querySelector('nav#nav')).not.toBeNull();
    expect(document.querySelectorAll('nav#nav button').length).toBe(7);

    const outputs = Array.from(document.querySelectorAll<HTMLElement>('div.out'));
    expect(outputs.length).toBeGreaterThan(5);
    for (const output of outputs) {
      expect(output.getAttribute('aria-live')).not.toBeNull();
      expect(['status', 'alert']).toContain(output.getAttribute('role'));
    }

    const toast = document.getElementById('toast') as HTMLElement;
    expect(toast.getAttribute('role')).toBe('status');
    expect(toast.getAttribute('aria-live')).toBe('polite');
    expect(document.getElementById('status-live')?.getAttribute('aria-live')).toBe('polite');
  });

  it('renders JSON errors into an alert/polite live region', () => {
    mount();
    const input = panel('json').querySelector('textarea') as HTMLTextAreaElement;
    input.value = '{';
    (panel('json').querySelector('button.btn') as HTMLButtonElement).click();

    const output = document.getElementById('jsonOut') as HTMLElement;
    expect(output.className).toBe('out err');
    expect(output.getAttribute('role')).toBe('alert');
    expect(output.getAttribute('aria-live')).toBe('polite');
    expect(output.textContent).toContain('Invalid JSON');
    expect(output.textContent).toContain('(near:');
  });

  it('includes visible focus styles for navigation and controls', () => {
    expect(terminalCss).toContain(':focus-visible');
    expect(terminalCss).toMatch(/nav button:focus-visible/);
    expect(terminalCss).toMatch(/\.btn:focus-visible/);
    expect(terminalCss).toMatch(/\.copy:focus-visible/);
    expect(terminalCss).toMatch(/\.panel\[hidden\]\s*\{\s*display:\s*none/);
  });
});

describe('security regressions', () => {
  it('contains no innerHTML or outerHTML assignments in src', () => {
    const sources = Object.entries(sourceModules);
    expect(sources.length).toBeGreaterThan(10);
    for (const [path, source] of sources) {
      expect(source, path).not.toMatch(/\.(?:inner|outer)HTML\s*=/);
    }
  });
});

describe('tool registry', () => {
  const tool = (id: string, shortcutKey?: string): ToolDefinition => ({
    id,
    badge: id.slice(0, 2),
    navLabel: id,
    title: id,
    subtitle: 'test',
    description: 'test',
    category: 'inspection',
    shortcutKey,
    mount: () => undefined,
  });

  it('rejects empty registries, duplicate ids, and duplicate shortcuts', () => {
    expect(() => createToolRegistry([])).toThrow('at least one tool');
    expect(() => createToolRegistry([tool('a'), tool('a')])).toThrow('Duplicate tool id');
    expect(() => createToolRegistry([tool('a', '1'), tool('b', '1')])).toThrow('Duplicate tool shortcut');
    expect(() => createToolRegistry([tool(' ')])).toThrow('non-empty id');
  });

  it('resolves plain digits and Alt+1..Alt+3 while ignoring browser modifiers', () => {
    const registry = createToolRegistry([tool('a', '1'), tool('b', '0'), tool('c', 'alt+1')]);
    const event = (key: string, modifiers: Partial<KeyboardEventInit> = {}) => ({
      key,
      altKey: false,
      ctrlKey: false,
      metaKey: false,
      shiftKey: false,
      ...modifiers,
    });

    expect(registry.getByShortcut('1')?.id).toBe('a');
    expect(registry.resolveShortcut(event('1'))?.id).toBe('a');
    expect(registry.resolveShortcut(event('0'))?.id).toBe('b');
    expect(registry.resolveShortcut(event('1', { altKey: true }))?.id).toBe('c');
    expect(registry.resolveShortcut(event('1', { ctrlKey: true }))).toBeUndefined();
    expect(registry.resolveShortcut(event('1', { metaKey: true }))).toBeUndefined();
    expect(registry.resolveShortcut(event('1', { shiftKey: true }))).toBeUndefined();
    expect(registry.resolveShortcut(event('x'))).toBeUndefined();
    expect(registry.resolveShortcut(event('2', { altKey: true }))).toBeUndefined();
  });

  it('cycles in both directions and recovers from an unknown current id', () => {
    const registry = createToolRegistry([tool('a', '1'), tool('b', '2'), tool('c', '3')]);
    expect(registry.cycle('a', 1).id).toBe('b');
    expect(registry.cycle('a', -1).id).toBe('c');
    expect(registry.cycle('missing', 1).id).toBe('a');
    expect(registry.cycle('missing', -1).id).toBe('c');
    expect(registry.has('b')).toBe(true);
    expect(registry.get('missing')).toBeUndefined();
  });

  it('detects form controls', () => {
    expect(isFormControl(null)).toBe(false);
    expect(isFormControl(document.createElement('div'))).toBe(false);
    expect(isFormControl(document.createElement('input'))).toBe(true);
    expect(isFormControl(document.createElement('textarea'))).toBe(true);
    expect(isFormControl(document.createElement('select'))).toBe(true);
  });
});
