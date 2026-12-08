import type { ToolDefinition } from '../../core/tool-registry';
import { appendButton, appendRow, createElement } from '../../ui/components';
import { generateUuids } from './uuid.core';

export const uuidTool: ToolDefinition = {
  id: 'uuid',
  badge: 'uid',
  navLabel: 'uuid',
  title: 'uuid',
  subtitle: 'generator',
  description: 'click any uuid to copy it',
  category: 'generation',
  shortcutKey: '5',
  mount(container, ctx) {
    const row = appendRow(container);
    const list = createElement('div', 'uuids');
    list.id = 'uuidList';
    list.setAttribute('role', 'group');
    list.setAttribute('aria-label', 'Generated UUIDs');
    container.append(list);

    const render = (count: number): void => {
      list.replaceChildren();
      try {
        for (const value of generateUuids(count)) {
          const item = createElement('button', 'out', value);
          item.type = 'button';
          item.setAttribute('aria-label', `Copy UUID ${value}`);
          item.addEventListener('click', () => ctx.copy(value));
          list.append(item);
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        const failure = createElement('div', 'out err', `✗ ${message}`);
        failure.setAttribute('role', 'alert');
        failure.setAttribute('aria-live', 'polite');
        list.append(failure);
      }
    };

    appendButton(row, { id: 'uuid1', label: 'generate 1', onClick: () => render(1) });
    appendButton(row, { id: 'uuid5', label: 'generate 5', variant: 'ghost', onClick: () => render(5) });
  },
};
