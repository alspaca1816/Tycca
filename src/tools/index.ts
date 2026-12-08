import type { ToolDefinition } from '../core/tool-registry';
import { base64Tool } from './base64/base64.view';
import { caseTool } from './case/case.view';
import { hashTool } from './hash/hash.view';
import { jsonTool } from './json/json.view';
import { timestampTool } from './ts/ts.view';
import { urlTool } from './url/url.view';
import { uuidTool } from './uuid/uuid.view';

/** Ordered legacy registry. Shortcuts 1-7 are assigned by array position. */
export const tools: readonly ToolDefinition[] = [
  jsonTool,
  base64Tool,
  urlTool,
  hashTool,
  uuidTool,
  timestampTool,
  caseTool,
];
