import type { ToolDefinition } from '../../core/tool-registry';
import {
  appendButton,
  appendOutput,
  appendOutputHead,
  appendRow,
  appendSelect,
  appendTextArea,
  setOutput,
} from '../../ui/components';
import { digestText, HASH_ALGORITHMS, type HashAlgorithm } from './hash.core';

export const hashTool: ToolDefinition = {
  id: 'hash',
  badge: 'sha',
  navLabel: 'hash',
  title: 'sha',
  subtitle: 'hash generator',
  description: 'SHA-1 / 256 / 384 / 512, hex output',
  category: 'inspection',
  shortcutKey: '4',
  mount(container, ctx) {
    const input = appendTextArea(container, {
      id: 'hashIn',
      label: 'input',
      placeholder: 'Text to hash…',
    });
    const row = appendRow(container);
    const algorithm = appendSelect(row, {
      id: 'hashAlgo',
      ariaLabel: 'Hash algorithm',
      options: HASH_ALGORITHMS,
      selected: 'SHA-256',
    });
    const output = (() => {
      appendOutputHead(container, 'digest', {
        ariaLabel: 'Copy hash digest',
        onCopy: () => ctx.copy(output.textContent?.trim() ?? ''),
      });
      return appendOutput(container, { id: 'hashOut' });
    })();

    appendButton(row, {
      id: 'hashGo',
      label: 'compute',
      onClick: () => {
        void digestText(input.value, algorithm.value as HashAlgorithm).then((result) => {
          setOutput(output, result.ok ? result.value : result.error, result.ok ? 'ok' : 'err');
        });
      },
    });
  },
};
