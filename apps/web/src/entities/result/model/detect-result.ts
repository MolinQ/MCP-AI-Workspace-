import type { ContentBlock, ToolResult } from '@mcp-ai/shared';

export type TableRow = Record<string, unknown>;

export type ResultView =
  | { kind: 'table'; columns: string[]; rows: TableRow[]; raw: string }
  | { kind: 'json'; value: unknown; raw: string }
  | { kind: 'markdown'; text: string }
  | { kind: 'code'; text: string; language: string }
  | { kind: 'text'; text: string }
  | { kind: 'image'; data: string; mimeType: string }
  | { kind: 'link'; uri: string; label: string };

const MAX_COLUMNS = 24;
const MARKDOWN_PATTERN =
  /(^|\n)(#{1,6}\s|```|>\s|[-*+]\s+\S|\d+\.\s+\S)|\|.*\|\s*\n\s*\|?\s*:?-{3,}|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\)/;

const CODE_LANGUAGES: Record<string, string> = {
  'application/javascript': 'javascript',
  'text/javascript': 'javascript',
  'application/typescript': 'typescript',
  'text/x-python': 'python',
  'application/x-sh': 'bash',
  'application/xml': 'xml',
  'text/xml': 'xml',
  'text/html': 'html',
  'text/css': 'css',
  'application/sql': 'sql',
  'application/yaml': 'yaml',
  'text/yaml': 'yaml',
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function tableFromValue(value: unknown): { columns: string[]; rows: TableRow[] } | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  if (!value.every(isPlainObject)) return null;
  const columns: string[] = [];
  for (const row of value) {
    for (const key of Object.keys(row)) {
      if (!columns.includes(key)) columns.push(key);
      if (columns.length >= MAX_COLUMNS) break;
    }
  }
  return { columns, rows: value };
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"') {
      if (quoted && line[index + 1] === '"') {
        current += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === ',' && !quoted) {
      cells.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  cells.push(current);
  return cells.map((cell) => cell.trim());
}

export function parseCsv(text: string): { columns: string[]; rows: TableRow[] } | null {
  const lines = text.trim().split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return null;
  const columns = splitCsvLine(lines[0] ?? '');
  if (columns.length < 2) return null;
  const rows = lines.slice(1).map(splitCsvLine);
  if (!rows.every((row) => row.length === columns.length)) return null;
  return {
    columns,
    rows: rows.map((row) =>
      Object.fromEntries(columns.map((column, index) => [column, row[index]])),
    ),
  };
}

function tryParseJson(text: string): { ok: true; value: unknown } | { ok: false } {
  const trimmed = text.trim();
  if (!/^[[{]/.test(trimmed)) return { ok: false };
  try {
    return { ok: true, value: JSON.parse(trimmed) };
  } catch {
    return { ok: false };
  }
}

export function viewFromJson(value: unknown, raw: string): ResultView {
  const table = tableFromValue(value);
  if (table) return { kind: 'table', ...table, raw };
  if (isPlainObject(value)) {
    const entries = Object.values(value);
    if (entries.length === 1) {
      const nested = tableFromValue(entries[0]);
      if (nested) return { kind: 'table', ...nested, raw };
    }
  }
  return { kind: 'json', value, raw };
}

export function viewFromText(text: string, mimeType?: string | null): ResultView {
  const mime = mimeType?.toLowerCase() ?? '';
  const json = tryParseJson(text);
  if (json.ok && (!mime || mime.includes('json') || mime.startsWith('text/'))) {
    return viewFromJson(json.value, text);
  }
  if (mime.includes('csv') || (!mime && text.includes(','))) {
    const table = parseCsv(text);
    if (table) return { kind: 'table', ...table, raw: text };
  }
  const language = CODE_LANGUAGES[mime];
  if (language) return { kind: 'code', text, language };
  if (mime.includes('markdown') || MARKDOWN_PATTERN.test(text)) {
    return { kind: 'markdown', text };
  }
  return { kind: 'text', text };
}

function viewFromBlock(block: ContentBlock): ResultView | null {
  switch (block.type) {
    case 'text':
      return block.text !== undefined ? viewFromText(block.text) : null;
    case 'image':
      return block.data
        ? { kind: 'image', data: block.data, mimeType: block.mimeType ?? 'image/png' }
        : null;
    case 'resource':
      if (block.resource?.text !== undefined) {
        return viewFromText(block.resource.text, block.resource.mimeType);
      }
      return block.resource
        ? { kind: 'link', uri: block.resource.uri, label: block.resource.uri }
        : null;
    case 'resource_link':
      return block.uri
        ? { kind: 'link', uri: block.uri, label: block.name ?? block.uri }
        : null;
    default:
      return { kind: 'json', value: block, raw: JSON.stringify(block, null, 2) };
  }
}

export function buildResultViews(result: ToolResult): ResultView[] {
  const views = result.content
    .map(viewFromBlock)
    .filter((view): view is ResultView => view !== null);
  if (views.length === 0 && result.structuredContent !== undefined) {
    const raw = JSON.stringify(result.structuredContent, null, 2);
    views.push(viewFromJson(result.structuredContent, raw));
  }
  return views;
}

export function viewTitle(view: ResultView): string {
  switch (view.kind) {
    case 'table':
      return `Table · ${view.rows.length} ${view.rows.length === 1 ? 'row' : 'rows'}`;
    case 'json':
      return 'JSON';
    case 'markdown':
      return 'Markdown';
    case 'code':
      return `Code · ${view.language}`;
    case 'image':
      return `Image · ${view.mimeType}`;
    case 'link':
      return 'Resource link';
    default:
      return 'Text';
  }
}

export function viewExport(view: ResultView): {
  text: string;
  extension: string;
  mimeType: string;
} {
  switch (view.kind) {
    case 'table': {
      const isJson = /^[[{]/.test(view.raw.trim());
      return {
        text: view.raw,
        extension: isJson ? 'json' : 'csv',
        mimeType: isJson ? 'application/json' : 'text/csv',
      };
    }
    case 'json':
      return { text: view.raw, extension: 'json', mimeType: 'application/json' };
    case 'markdown':
      return { text: view.text, extension: 'md', mimeType: 'text/markdown' };
    case 'code':
      return { text: view.text, extension: 'txt', mimeType: 'text/plain' };
    case 'image':
      return { text: view.data, extension: 'b64', mimeType: 'text/plain' };
    case 'link':
      return { text: view.uri, extension: 'txt', mimeType: 'text/plain' };
    default:
      return { text: view.text, extension: 'txt', mimeType: 'text/plain' };
  }
}
