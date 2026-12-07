import cronstrue from 'cronstrue';
import { diffLines } from 'diff';
import { parse as parseToml, stringify as stringifyToml } from 'smol-toml';
import { format as formatSql } from 'sql-formatter';
import { describe, expect, it } from 'vitest';
import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';

import indexHtml from '../../index.html?raw';
import terminalCss from '../../src/styles/terminal.css?raw';

describe('TC-001 project scaffolding', () => {
  it('extracts the baseline stylesheet with the corrected universal selector', () => {
    expect(terminalCss).toContain('* { box-sizing: border-box');
    expect(terminalCss).not.toMatch(/^\s*-\s*\{\s*box-sizing/m);
  });

  it('wires index.html to the Vite entry point and extracted stylesheet', () => {
    expect(indexHtml).toContain('<link rel="stylesheet" href="/src/styles/terminal.css">');
    expect(indexHtml).toContain('<script type="module" src="/src/main.ts"></script>');
    expect(indexHtml).not.toContain('<style>');
  });

  it('resolves every approved runtime dependency through ESM imports', () => {
    expect(diffLines('alpha\n', 'beta\n').length).toBeGreaterThan(0);

    const yamlDocument = stringifyYaml({ key: 'value' });
    expect(parseYaml(yamlDocument)).toEqual({ key: 'value' });

    const tomlDocument = stringifyToml({ key: 'value' });
    expect(parseToml(tomlDocument)).toEqual({ key: 'value' });

    expect(cronstrue.toString('*/15 * * * *')).toContain('15 minutes');
    expect(formatSql('select 1', { language: 'sqlite', keywordCase: 'upper' })).toContain('SELECT');
  });
});
