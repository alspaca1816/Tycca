import type { ToolDefinition } from '../../core/tool-registry';
import {
  appendButton,
  appendOutput,
  appendOutputHead,
  appendRow,
  appendTextInput,
  setOutput,
} from '../../ui/components';
import { convertTimestamp, formatNow } from './ts.core';

export const timestampTool: ToolDefinition = {
  id: 'ts',
  badge: 'time',
  navLabel: 'timestamp',
  title: 'time',
  subtitle: 'timestamp converter',
  description: 'unix seconds/ms ⇄ readable date — auto-detects which side you gave',
  category: 'inspection',
  shortcutKey: '6',
  mount(container, _ctx) {
    appendOutputHead(container, 'now');
    const now = appendOutput(container, { id: 'tsNow', className: 'out ok', live: 'off' });

    const input = appendTextInput(container, {
      id: 'tsIn',
      label: 'input',
      placeholder: 'e.g. 1732900000  or  2026-11-29T14:00:00Z',
    });
    const row = appendRow(container);
    appendOutputHead(container, 'stdout');
    const output = appendOutput(container, { id: 'tsOut' });

    let timer: ReturnType<typeof setInterval> | undefined;

    const tick = (): void => {
      now.textContent = formatNow(new Date());
    };
    const start = (): void => {
      if (timer !== undefined) return;
      tick();
      timer = setInterval(tick, 1000);
    };
    const stop = (): void => {
      if (timer !== undefined) {
        clearInterval(timer);
        timer = undefined;
      }
    };

    appendButton(row, {
      id: 'tsGo',
      label: 'convert',
      onClick: () => {
        const result = convertTimestamp(input.value);
        setOutput(output, result.ok ? result.value : result.error, result.ok ? 'ok' : 'err');
      },
    });

    container.addEventListener('devtool:activate', start);
    container.addEventListener('devtool:deactivate', stop);
    if (!container.hidden) start();

    return () => {
      stop();
      container.removeEventListener('devtool:activate', start);
      container.removeEventListener('devtool:deactivate', stop);
    };
  },
};
