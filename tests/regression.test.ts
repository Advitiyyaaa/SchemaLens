import { expect, it } from 'vitest';
import { generate } from '../src/lib/regression';
import { validate } from '../src/lib/validate';

it('groups repeated diagnostics and retains a full contract check', () => {
  const schema = '{"type":"integer"}';
  const errors = validate('"a"', schema);
  const result = generate('Vitest','"a"',schema,[...errors,...errors],false,'');
  expect(result.count).toBe(2);
  expect(result.code).toContain('(root) satisfies type');
  expect(result.code).toContain('expect(valid).toBe(true)');
});

it('escapes missing keys consistently with JSON Pointer', () => {
  const schema = '{"required":["a/b~"]}';
  const result = generate('Jest','{}',schema,validate('{}',schema),false,'');
  expect(result.code).toContain('/a~1b~0 satisfies required');
  expect(result.name).toBe('response.test.cjs');
});

it('keeps separate fixture values out of the generated file', () => {
  for (const framework of ['Jest','Vitest'] as const) {
    const result = generate(framework,'{"private":"token"}','{}',[],true,'');
    expect(result.count).toBe(1);
    expect(result.code).not.toContain('token');
    expect(result.code).toContain('response.json');
  }
});

it('preserves unusual keys as data and escapes HTML', () => {
  const input = '{"__proto__":"</script>","a":"quoted"}';
  const code = generate('Vitest',input,'true',[],false,'').code;
  expect(code).not.toContain('</script>');
  const literal = code.match(/const response = JSON.parse\((.*)\);/)![1];
  expect(JSON.parse(literal)).toEqual(input);
});

it('uses 2020-12 for modern schemas and preserves operation context', () => {
  const result = generate('Jest','[]','{"$schema":"https://json-schema.org/draft/2020-12/schema"}',[],false,'GET /items');
  expect(result.code).toContain('ajv/dist/2020.js');
  expect(result.code).toContain('GET /items matches the schema');
});

it('rejects parser errors', () => {
  expect(() => generate('Jest','{','{}',validate('{','{}'),false,'')).toThrow();
});
