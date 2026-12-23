import { describe, expect, it } from 'vitest';
import { describeSchema, initialValues, toArguments, type JsonSchema } from './json-schema';

const schema: JsonSchema = {
  type: 'object',
  required: ['title', 'priority'],
  properties: {
    title: { type: 'string', minLength: 3, description: 'Short title' },
    priority: { type: 'string', enum: ['low', 'medium', 'high'], default: 'medium' },
    estimate: { type: 'integer', minimum: 1, maximum: 10 },
    ratio: { type: 'number' },
    urgent: { type: 'boolean' },
    tags: { type: 'array', items: { type: 'string' } },
    owner: {
      type: 'object',
      required: ['name'],
      properties: { name: { type: 'string' }, email: { type: 'string', format: 'email' } },
    },
    metadata: { type: 'object' },
    dueDate: { anyOf: [{ type: 'string', format: 'date' }, { type: 'null' }] },
  },
};

describe('describeSchema', () => {
  const fields = describeSchema(schema);
  const byName = Object.fromEntries(fields.map((field) => [field.name, field]));

  it('maps JSON schema types to field kinds', () => {
    expect(byName['title']?.kind).toBe('string');
    expect(byName['priority']?.kind).toBe('enum');
    expect(byName['estimate']?.kind).toBe('integer');
    expect(byName['ratio']?.kind).toBe('number');
    expect(byName['urgent']?.kind).toBe('boolean');
    expect(byName['tags']?.kind).toBe('array');
    expect(byName['owner']?.kind).toBe('object');
    expect(byName['metadata']?.kind).toBe('json');
  });

  it('unwraps nullable unions', () => {
    expect(byName['dueDate']?.kind).toBe('string');
    expect(byName['dueDate']?.schema.format).toBe('date');
  });

  it('marks required fields and builds nested paths', () => {
    expect(byName['title']?.required).toBe(true);
    expect(byName['estimate']?.required).toBe(false);
    expect(byName['owner']?.children.map((child) => child.path)).toEqual([
      'owner.name',
      'owner.email',
    ]);
  });

  it('humanizes labels', () => {
    expect(byName['dueDate']?.label).toBe('Due Date');
  });
});

describe('toArguments', () => {
  const fields = describeSchema(schema);

  it('applies defaults and reports missing required fields', () => {
    const values = initialValues(fields);
    expect(values['priority']).toBe('1');
    const result = toArguments(fields, values);
    expect(result.errors['title']).toBe('Required');
  });

  it('converts form values into typed arguments', () => {
    const values = {
      ...initialValues(fields),
      title: 'Write tests',
      estimate: '3',
      ratio: '0.5',
      urgent: true,
      tags: ['a', '', 'b'],
      'owner.name': 'Alice',
      metadata: '{"source":"ui"}',
    };
    const result = toArguments(fields, values);
    expect(result.errors).toEqual({});
    expect(result.args).toEqual({
      title: 'Write tests',
      priority: 'medium',
      estimate: 3,
      ratio: 0.5,
      urgent: true,
      tags: ['a', 'b'],
      owner: { name: 'Alice' },
      metadata: { source: 'ui' },
    });
  });

  it('validates numbers, ranges, lengths and JSON', () => {
    const values = {
      ...initialValues(fields),
      title: 'ab',
      estimate: '42',
      ratio: 'abc',
      metadata: '{oops',
      'owner.name': 'Bob',
    };
    const { errors } = toArguments(fields, values);
    expect(errors['title']).toMatch(/At least 3/);
    expect(errors['estimate']).toMatch(/≤ 10/);
    expect(errors['ratio']).toBe('Enter a number');
    expect(errors['metadata']).toBe('Enter valid JSON');
  });

  it('round-trips existing arguments into form values', () => {
    const values = initialValues(fields, { title: 'Hello', priority: 'high', tags: ['x'] });
    expect(values['title']).toBe('Hello');
    expect(values['priority']).toBe('2');
    expect(values['tags']).toEqual(['x']);
  });

  it('omits empty optional objects', () => {
    const optional = describeSchema({
      type: 'object',
      properties: { filter: { type: 'object', properties: { q: { type: 'string' } } } },
    });
    expect(toArguments(optional, initialValues(optional)).args).toEqual({});
  });
});
