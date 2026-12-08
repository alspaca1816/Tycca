export type ToolCategory = 'encoding' | 'formatting' | 'inspection' | 'generation' | 'comparison';

export interface ToolContext {
  copy: (text: string, toastMessage?: string) => void;
  setStatusHint: (hint: string) => void;
}

export interface ToolDefinition {
  readonly id: string;            // Stable slug, e.g. 'json', 'jwt', 'regex'
  readonly badge: string;         // 2-4 char nav icon text, e.g. '{}', 'jwt', 'rx'
  readonly navLabel: string;      // Sidebar button label
  readonly title: string;         // Terminal header bold title
  readonly subtitle: string;      // Terminal header suffix
  readonly description: string;   // ';; ' description line
  readonly category: ToolCategory;
  /**
   * Declarative shortcut for tools 1-10 (`'1'`..`'9'`, `'0'`) or tools 11-13
   * (`'alt+1'`..`'alt+3'`). `[` and `]` always cycle previous/next and are
   * handled by the shell, not stored on a tool definition.
   */
  readonly shortcutKey?: string;
  mount(container: HTMLElement, ctx: ToolContext): void | (() => void);
}

export interface ToolRegistry {
  readonly tools: readonly ToolDefinition[];
  readonly ids: readonly string[];
  get(id: string): ToolDefinition | undefined;
  has(id: string): boolean;
  getByShortcut(key: string): ToolDefinition | undefined;
  resolveShortcut(event: Pick<KeyboardEvent, 'key' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'>): ToolDefinition | undefined;
  cycle(currentId: string, direction: -1 | 1): ToolDefinition;
}

export function isFormControl(element: Element | null): boolean {
  if (!element) return false;
  return element.tagName === 'INPUT' || element.tagName === 'TEXTAREA' || element.tagName === 'SELECT';
}

export function createToolRegistry(tools: readonly ToolDefinition[]): ToolRegistry {
  if (tools.length === 0) {
    throw new Error('ToolRegistry requires at least one tool');
  }

  const byId = new Map<string, ToolDefinition>();
  const byShortcut = new Map<string, ToolDefinition>();

  for (const tool of tools) {
    if (!tool.id.trim()) {
      throw new Error('Every tool must have a non-empty id');
    }
    if (byId.has(tool.id)) {
      throw new Error(`Duplicate tool id: ${tool.id}`);
    }
    if (tool.shortcutKey) {
      if (byShortcut.has(tool.shortcutKey)) {
        throw new Error(`Duplicate tool shortcut: ${tool.shortcutKey}`);
      }
      byShortcut.set(tool.shortcutKey, tool);
    }
    byId.set(tool.id, tool);
  }

  const registered = Object.freeze([...tools]);
  const ids = Object.freeze(registered.map((tool) => tool.id));

  const get = (id: string): ToolDefinition | undefined => byId.get(id);
  const has = (id: string): boolean => byId.has(id);
  const getByShortcut = (key: string): ToolDefinition | undefined => byShortcut.get(key);

  const resolveShortcut: ToolRegistry['resolveShortcut'] = (event) => {
    if (event.ctrlKey || event.metaKey) return undefined;

    if (event.altKey) {
      if (!/^[1-3]$/.test(event.key)) return undefined;
      return byShortcut.get(`alt+${event.key}`);
    }

    if (event.shiftKey) return undefined;
    return byShortcut.get(event.key);
  };

  const cycle = (currentId: string, direction: -1 | 1): ToolDefinition => {
    const currentIndex = ids.indexOf(currentId);
    const start = currentIndex === -1 ? (direction === 1 ? -1 : 0) : currentIndex;
    const nextIndex = (start + direction + registered.length) % registered.length;
    return registered[nextIndex] as ToolDefinition;
  };

  return {
    tools: registered,
    ids,
    get,
    has,
    getByShortcut,
    resolveShortcut,
    cycle,
  };
}
