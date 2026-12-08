import type { ToolDefinition } from '../../core/tool-registry';
import { appendTextInput, createElement } from '../../ui/components';
import { convertCases } from './case.core';

export const caseTool: ToolDefinition = {
  id: 'case',
  badge: 'Aa',
  navLabel: 'case',
  title: 'case',
  subtitle: 'converter',
  description: 'type once, get every casing — click a box to copy',
  category: 'formatting',
  shortcutKey: '7',
  mount(container, ctx) {
    const input = appendTextInput(container, {
      id: 'caseIn',
      label: 'input',
      placeholder: 'some text or camelCaseInput',
    });

    const grid = createElement('div', 'case-grid');
    grid.id = 'caseGrid';
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', 'Case conversions');
    container.append(grid);

    const values: HTMLElement[] = [];
    for (const conversion of convertCases('')) {
      const item = createElement('button', 'case-item');
      item.type = 'button';
      item.setAttribute('aria-label', `Copy ${conversion.name} conversion`);
      const name = createElement('b', undefined, conversion.name);
      const value = createElement('code', undefined, conversion.value);
      item.append(name, value);
      item.addEventListener('click', () => ctx.copy(value.textContent ?? ''));
      grid.append(item);
      values.push(value);
    }

    const render = (): void => {
      const conversions = convertCases(input.value);
      conversions.forEach((conversion, index) => {
        const target = values[index];
        if (target) target.textContent = conversion.value;
      });
    };

    input.addEventListener('input', render);
    render();
  },
};
