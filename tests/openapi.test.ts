import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { importSpec, extractSchema } from '../src/lib/openapi';
import { validate } from '../src/lib/validate';

function fixture(schema: unknown, version = '3.1.0') {
  const media = { 'application/json': { schema } };
  const responses = { '200': { $ref: '#/components/responses/Ok' }, '204': { description: 'Empty' } };
  const spec = importSpec(JSON.stringify({
    openapi: version,
    paths: { '/test': { parameters: [], get: { responses } } },
    components: { responses: { Ok: { content: media } }, schemas: {
      Node: { type: 'object', properties: { next: { $ref: '#/components/schemas/Node' } } }
    } }
  }));
  return extractSchema(spec, spec.choices[0]);
}

describe('OpenAPI response extraction', () => {
  it('indexes YAML by operation, status and media type', () => {
    const spec = importSpec(readFileSync('static/sample-api.yaml','utf8'));
    expect(spec.choices.map(c => c.status)).toEqual(['200','404','201','201']);
    expect(spec.choices[1].media).toBe('application/problem+json');
    expect(validate('{"email":"x@y.io","id":2}', extractSchema(spec, spec.choices[0]))).toEqual([]);
    expect(validate('{}', extractSchema(spec, spec.choices[1]))[0].path).toBe('/message');
  });
  it('resolves local response and recursive component references', () => {
    const schema = fixture({ $ref: '#/components/schemas/Node' });
    expect(validate('{"next":{}}', schema)).toEqual([]);
    expect(validate('{"next":42}', schema)[0].path).toBe('/next');
  });
  it('runs 2020-12 tuple validation', () => {
    const schema = fixture({ type:'array', prefixItems: [{type:'integer'}], items:false });
    expect(validate('[12]', schema)).toEqual([]);
    expect(validate('["12"]', schema)[0].path).toBe('/0');
  });
  it('preserves nullable and exclusive limits in 3.0', () => {
    const schema = fixture({ type:'number', nullable:true, minimum:1, exclusiveMinimum:true }, '3.0.3');
    expect(validate('null', schema)).toEqual([]);
    expect(validate('1', schema)[0].source).toBe('response');
    expect(validate('2', schema)).toEqual([]);
  });
  it('does not discard a boolean false schema', () => {
    expect(validate('42', fixture(false))[0].source).toBe('response');
  });
  it('does not dereference examples or fetch remote schemas', () => {
    expect(() => fixture({ example: { $ref: 'other.json' } })).not.toThrow();
    expect(() => fixture({ items: { $ref: 'other.json' } })).toThrow('local');
    expect(() => fixture({ $ref: '#/missing' })).toThrow('Missing');
  });
  it('rejects invalid, unsupported and bodyless documents', () => {
    expect(() => importSpec('{')).toThrow('syntax');
    expect(() => importSpec('swagger: "2.0"')).toThrow('OpenAPI');
    expect(() => importSpec('openapi: 3.0.3')).toThrow('No JSON');
  });
});
