import type { ToolDefinition } from '../../core/tool-registry';
import {
  appendButton,
  appendOutput,
  appendOutputHead,
  appendRow,
  appendTextArea,
  clearOutputIfStale,
  setOutput,
} from '../../ui/components';
import { processJson, type JsonMode } from './json.core';

export const jsonTool: ToolDefinition = {
  id: 'json',
  badge: '{}',
  navLabel: 'json',
  title: 'json',
  subtitle: 'format & validate',
  description: 'paste JSON, format it or check it — errors show the position',
  category: 'formatting',
  shortcutKey: '1',
  mount(container, _ctx) {
    const input = appendTextArea(container, {
      id: 'jsonIn',
      label: 'input',
      placeholder: '{"paste": "json here"}',
    });
    const row = appendRow(container);
    const output = (() => {
      appendOutputHead(container, 'stdout');
      return appendOutput(container, { id: 'jsonOut' });
    })();

    input.addEventListener('input', () => clearOutputIfStale(output));

    const run = (mode: JsonMode): void => {
      const result = processJson(input.value, mode);
      setOutput(output, result.ok ? result.value : result.error, result.ok ? 'ok' : 'err');
    };

    appendButton(row, { label: 'format', onClick: () => run('format') });
    appendButton(row, { label: 'minify', onClick: () => run('minify') });
    appendButton(row, { label: 'validate', variant: 'ghost', onClick: () => run('validate') });
  },
};
