import type { ToolDefinition } from '../../core/tool-registry';
import {
  appendButton,
  appendOutput,
  appendOutputHead,
  appendRow,
  appendTextArea,
  setOutput,
} from '../../ui/components';
import { processUrl, type UrlMode } from './url.core';

export const urlTool: ToolDefinition = {
  id: 'url',
  badge: 'url',
  navLabel: 'url',
  title: 'url',
  subtitle: 'encode / decode',
  description: 'encodeURIComponent both ways',
  category: 'encoding',
  shortcutKey: '3',
  mount(container, ctx) {
    const input = appendTextArea(container, {
      id: 'urlIn',
      label: 'input',
      placeholder: 'https://… or encoded string',
    });
    const row = appendRow(container);
    const output = (() => {
      appendOutputHead(container, 'stdout', {
        ariaLabel: 'Copy URL output',
        onCopy: () => ctx.copy(output.textContent?.trim() ?? ''),
      });
      return appendOutput(container, { id: 'urlOut' });
    })();

    const run = (mode: UrlMode): void => {
      const result = processUrl(input.value, mode);
      setOutput(output, result.ok ? result.value : result.error, result.ok ? 'ok' : 'err');
    };

    appendButton(row, { label: 'encode', onClick: () => run('encode') });
    appendButton(row, { label: 'decode', onClick: () => run('decode') });
  },
};
