import type { ToolDefinition } from '../../core/tool-registry';
import {
  appendButton,
  appendOutput,
  appendOutputHead,
  appendRow,
  appendTextArea,
  setOutput,
} from '../../ui/components';
import { processBase64, type Base64Mode } from './base64.core';

export const base64Tool: ToolDefinition = {
  id: 'base64',
  badge: 'b64',
  navLabel: 'base64',
  title: 'base64',
  subtitle: 'encode / decode',
  description: 'unicode-safe, both directions',
  category: 'encoding',
  shortcutKey: '2',
  mount(container, ctx) {
    const input = appendTextArea(container, {
      id: 'b64In',
      label: 'input',
      placeholder: 'Text or base64…',
    });
    const row = appendRow(container);
    const output = (() => {
      appendOutputHead(container, 'stdout', {
        ariaLabel: 'Copy base64 output',
        onCopy: () => ctx.copy(output.textContent?.trim() ?? ''),
      });
      return appendOutput(container, { id: 'b64Out' });
    })();

    const run = (mode: Base64Mode): void => {
      const result = processBase64(input.value, mode);
      setOutput(output, result.ok ? result.value : result.error, result.ok ? 'ok' : 'err');
    };

    appendButton(row, { label: 'encode', onClick: () => run('encode') });
    appendButton(row, { label: 'decode', onClick: () => run('decode') });
  },
};
