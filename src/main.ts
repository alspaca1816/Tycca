import { createClipboard } from './core/clipboard';
import { loadPreferences, savePreferences, type UiPreferences } from './core/storage';
import {
  createToolRegistry,
  isFormControl,
  type ToolContext,
  type ToolDefinition,
  type ToolRegistry,
} from './core/tool-registry';
import { tools as legacyTools } from './tools';
import { appendDescription, appendTermHeader, createElement } from './ui/components';
import {
  connectPwa,
  createPwaUi,
  type PwaController,
  type PwaIntegration,
} from './ui/pwa';

export interface AppOptions {
  tools?: readonly ToolDefinition[];
  pwa?: PwaIntegration;
}

export interface AppHandle {
  readonly registry: ToolRegistry;
  getActiveTool(): string;
  selectTool(id: string): void;
  destroy(): void;
}

function makeKbd(label: string): HTMLElement {
  return createElement('kbd', undefined, label);
}

export function mountApp(root: HTMLElement, options: AppOptions = {}): AppHandle {
  const registry = createToolRegistry(options.tools ?? legacyTools);
  root.replaceChildren();

  const shell = createElement('div', 'shell');
  const term = createElement('div', 'term');
  const pwaUi = createPwaUi();

  const chrome = createElement('div', 'chrome');
  const dots = createElement('div', 'dots');
  dots.append(createElement('span', 'r'), createElement('span', 'y'), createElement('span', 'g'));
  const title = createElement('div', 'title', 'dev-toolbox — bash — 80×24 — no network required');
  title.append(createElement('span', 'cursor'));
  chrome.append(dots, title, createElement('div', 'chrome-spacer'));

  const termBody = createElement('div', 'term-body');
  const nav = createElement('nav');
  nav.id = 'nav';
  nav.setAttribute('aria-label', 'Developer tools');
  const menuLabel = createElement('div', 'menu-label', 'TOOLS');
  menuLabel.setAttribute('aria-hidden', 'true');
  const menuFoot = createElement('div', 'menu-foot');
  menuFoot.append('v1.0 · local', document.createElement('br'), pwaUi.offlineFoot);
  nav.append(menuLabel, menuFoot);

  const main = createElement('main');
  main.id = 'workspace';

  const panels = new Map<string, HTMLElement>();
  const navButtons = new Map<string, HTMLButtonElement>();
  const cleanups = new Map<string, () => void>();

  for (const tool of registry.tools) {
    const button = createElement('button');
    button.type = 'button';
    button.dataset.tool = tool.id;
    button.setAttribute('aria-controls', `panel-${tool.id}`);
    const badge = createElement('span', 'ico', tool.badge);
    badge.setAttribute('aria-hidden', 'true');
    button.append(badge, document.createTextNode(tool.navLabel));
    button.addEventListener('click', () => selectTool(tool.id));
    nav.insertBefore(button, menuFoot);
    navButtons.set(tool.id, button);

    const panel = createElement('section', 'panel');
    panel.id = `panel-${tool.id}`;
    panel.dataset.tool = tool.id;
    panel.hidden = true;
    panel.setAttribute('aria-labelledby', `heading-${tool.id}`);
    appendTermHeader(panel, tool.title, tool.subtitle, `heading-${tool.id}`);
    appendDescription(panel, tool.description);
    main.append(panel);
    panels.set(tool.id, panel);
  }

  termBody.append(nav, main);

  const statusbar = createElement('div', 'statusbar');
  const shortcutStatus = createElement('span');
  const statusLive = createElement('span', undefined, 'everything runs locally');
  statusLive.id = 'status-live';
  statusLive.setAttribute('role', 'status');
  statusLive.setAttribute('aria-live', 'polite');
  shortcutStatus.append(
    createElement('span', 'key', 'keys:'),
    document.createTextNode(' '),
    makeKbd('1'),
    document.createTextNode('–'),
    makeKbd('7'),
    document.createTextNode(' switch tools · '),
    makeKbd('['),
    makeKbd(']'),
    document.createTextNode(' cycle · '),
    statusLive,
  );

  const modeStatus = createElement('span');
  modeStatus.append(
    createElement('span', 'key', 'mode:'),
    pwaUi.networkStatus,
    document.createTextNode(' · '),
    createElement('span', 'key', 'sw:'),
    pwaUi.swStatus,
    document.createTextNode(' · '),
    createElement('span', 'key', 'exit:'),
    document.createTextNode(' not today'),
  );
  statusbar.append(shortcutStatus, modeStatus);

  term.append(chrome, pwaUi.banner, termBody, statusbar);
  shell.append(term);

  const toast = createElement('div');
  toast.id = 'toast';
  toast.textContent = 'Copied ✓';
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');
  toast.setAttribute('aria-atomic', 'true');
  root.append(shell, toast);

  const pwaController: PwaController | undefined = options.pwa
    ? connectPwa(pwaUi, options.pwa)
    : undefined;

  const clipboard = createClipboard(toast);
  const context: ToolContext = {
    copy: clipboard.copy,
    setStatusHint: (hint: string) => {
      statusLive.textContent = hint.trim() || 'everything runs locally';
    },
  };

  for (const tool of registry.tools) {
    const panel = panels.get(tool.id);
    if (!panel) continue;
    try {
      const cleanup = tool.mount(panel, context);
      if (typeof cleanup === 'function') cleanups.set(tool.id, cleanup);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const failure = createElement('div', 'out err', `✗ Failed to mount ${tool.id}: ${message}`);
      failure.setAttribute('role', 'alert');
      failure.setAttribute('aria-live', 'polite');
      panel.append(failure);
    }
  }

  const preferences: UiPreferences = loadPreferences(registry.ids);
  let activeToolId = '';

  function selectTool(id: string): void {
    const tool = registry.get(id) ?? registry.get('json') ?? (registry.tools[0] as ToolDefinition);
    if (activeToolId === tool.id) return;

    if (activeToolId) {
      panels.get(activeToolId)?.dispatchEvent(new CustomEvent('devtool:deactivate'));
    }

    for (const [toolId, panel] of panels) {
      panel.hidden = toolId !== tool.id;
    }

    activeToolId = tool.id;
    preferences.activeTool = tool.id;

    for (const [toolId, button] of navButtons) {
      const active = toolId === tool.id;
      button.classList.toggle('active', active);
      if (active) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }

    panels.get(tool.id)?.dispatchEvent(new CustomEvent('devtool:activate'));
    savePreferences(preferences, registry.ids);
  }

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.isComposing) return;
    if (isFormControl(document.activeElement)) return;

    if (!event.altKey && !event.ctrlKey && !event.metaKey && (event.key === '[' || event.key === ']')) {
      event.preventDefault();
      selectTool(registry.cycle(activeToolId, event.key === '[' ? -1 : 1).id);
      return;
    }

    const tool = registry.resolveShortcut(event);
    if (tool) {
      event.preventDefault();
      selectTool(tool.id);
    }
  };

  document.addEventListener('keydown', onKeyDown);
  selectTool(preferences.activeTool);

  let destroyed = false;
  return {
    registry,
    getActiveTool: () => activeToolId,
    selectTool,
    destroy: () => {
      if (destroyed) return;
      destroyed = true;
      document.removeEventListener('keydown', onKeyDown);
      for (const cleanup of cleanups.values()) cleanup();
      pwaController?.destroy();
      clipboard.dispose();
      root.replaceChildren();
    },
  };
}

const appRoot = document.getElementById('app');
if (appRoot && !appRoot.hasAttribute('data-app-mounted')) {
  appRoot.setAttribute('data-app-mounted', '');
  mountApp(appRoot, {
    pwa: {
      loadRegister: async () => {
        const { registerSW } = await import('virtual:pwa-register');
        return (options) => registerSW(options);
      },
    },
  });
}
