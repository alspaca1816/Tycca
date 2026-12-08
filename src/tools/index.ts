import type { ToolDefinition } from '../core/tool-registry';
import { base64Tool } from './base64/base64.view';
import { caseTool } from './case/case.view';
import { hashTool } from './hash/hash.view';
import { jsonTool } from './json/json.view';
import { timestampTool } from './ts/ts.view';
import { urlTool } from './url/url.view';
import { uuidTool } from './uuid/uuid.view';

/**
* Ordered registry. Array order drives navigation layout and `[` / `]`
* cycling. Keyboard shortcuts are NOT derived from position — every tool
* declares its `shortcutKey` explicitly ('1'..'7' for the legacy tools;
* future tools will add '8', '9', '0' and 'alt+1'..'alt+3' per ADR-0003).
*/

export const tools: readonly ToolDefinition[] = [
  jsonTool,
  base64Tool,
  urlTool,
  hashTool,
  uuidTool,
  timestampTool,
  caseTool,
];
