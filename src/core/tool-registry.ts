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
  readonly shortcutKey?: string;  // '1'..'9', '0' for top 10 tools; Alt+letter or click for all
  mount(container: HTMLElement, ctx: ToolContext): void | (() => void);
}