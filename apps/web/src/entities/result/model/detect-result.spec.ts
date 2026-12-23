import { describe, expect, it } from 'vitest';
import { buildResultViews, parseCsv, viewFromText } from './detect-result';

describe('viewFromText', () => {
  it('renders arrays of objects as tables', () => {
    const view = viewFromText(JSON.stringify([{ id: 1, name: 'a' }, { id: 2, title: 'b' }]));
    expect(view.kind).toBe('table');
    if (view.kind === 'table') {
      expect(view.columns).toEqual(['id', 'name', 'title']);
      expect(view.rows).toHaveLength(2);
    }
  });

  it('unwraps single-key objects that wrap a list', () => {
    const view = viewFromText(JSON.stringify({ tasks: [{ id: 'T1' }] }));
    expect(view.kind).toBe('table');
  });

  it('renders other JSON as a tree', () => {
    expect(viewFromText('{"city":"Berlin","temperature":12}').kind).toBe('json');
  });

  it('detects markdown', () => {
    expect(viewFromText('# Title\n\n- one\n- two').kind).toBe('markdown');
    expect(viewFromText('Some **bold** text').kind).toBe('markdown');
  });

  it('detects CSV tables', () => {
    const view = viewFromText('month,revenue\n2026-07,100\n2026-08,120');
    expect(view.kind).toBe('table');
  });

  it('uses mime types for code', () => {
    const view = viewFromText('print(1)', 'text/x-python');
    expect(view).toEqual({ kind: 'code', text: 'print(1)', language: 'python' });
  });

  it('falls back to plain text', () => {
    expect(viewFromText('Just a sentence.').kind).toBe('text');
  });
});

describe('parseCsv', () => {
  it('handles quoted cells', () => {
    const table = parseCsv('name,note\n"Doe, John","said ""hi"""');
    expect(table?.rows[0]).toEqual({ name: 'Doe, John', note: 'said "hi"' });
  });

  it('rejects ragged rows', () => {
    expect(parseCsv('a,b\n1,2,3')).toBeNull();
  });
});

describe('buildResultViews', () => {
  it('builds one view per content block', () => {
    const views = buildResultViews({
      content: [
        { type: 'text', text: '[{"a":1}]' },
        { type: 'image', data: 'AAAA', mimeType: 'image/png' },
      ],
    });
    expect(views.map((view) => view.kind)).toEqual(['table', 'image']);
  });

  it('falls back to structured content', () => {
    const views = buildResultViews({ content: [], structuredContent: { ok: true } });
    expect(views[0]?.kind).toBe('json');
  });
});
