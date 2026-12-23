import { describe, expect, it } from 'vitest';
import { validate } from '../src/lib/validate';
import { examples, pretty } from '../src/lib/examples';

describe('validation', () => {
  it('finds errors at the original offsets', () => {
    const text = pretty(examples[0].response);
    const issues = validate(text, pretty(examples[0].schema));
    expect(issues.map(issue => issue.path)).toEqual(['/id', '/email', '/profile/age']);
    expect(text.slice(issues[2].from, issues[2].to)).toBe('-2');
  });
  it('accepts a valid response', () => {
    expect(validate(pretty(examples[1].response), pretty(examples[1].schema))).toEqual([]);
  });
  it('locates a missing field inside an array', () => {
    expect(validate(pretty(examples[2].response), pretty(examples[2].schema))[0].path).toBe('/1/count');
  });
  it('identifies malformed JSON in each editor', () => {
    expect(validate('{', '{}')[0].source).toBe('response');
    expect(validate('{}', '{')[0].source).toBe('schema');
  });
  it('rejects an invalid schema', () => {
    expect(validate('{}', '{"type":"user"}')[0].source).toBe('schema');
  });
  it('never treats an asynchronous result as a pass', () => {
    expect(validate('42', '{"$async":true,"type":"string"}')[0].source).toBe('schema');
  });
  it('selects values with reserved pointer characters', () => {
    const body = '{"a/b~":false}';
    const [issue] = validate(body, '{"properties":{"a/b~":{"type":"number"}}}');
    expect(issue.path).toBe('/a~1b~0');
    expect(body.slice(issue.from, issue.to)).toBe('false');
  });
  it('omits private values and field names from AI diagnostics', () => {
    const schema = { required: ['private'], properties: { secret: { type: 'number' } } };
    const issues = validate('{"secret":"hidden"}', pretty(schema));
    expect(issues.map(i => i.rule)).toEqual([
      'A required object property is missing.', 'Expected number, received string.'
    ]);
  });
  it('keeps invalid JSON and schema parser messages out of AI', () => {
    expect(validate('{"secret":', '{}')[0].rule).toBeUndefined();
    expect(validate('{}', '{"type":"private"}')[0].rule).toBeUndefined();
  });
  it('sends only supported diagnostics and omits numeric limits', () => {
    expect(validate('"hello"', '{"maxLength":3}')[0].rule).toBe(
      'The string is too long. Shorten the text to the allowed character count.'
    );
    expect(validate('[]', '{"minItems":4}')[0].rule).toBeUndefined();
  });
  it('supports boolean schemas and root values', () => {
    expect(validate('null', 'false')[0].path).toBe('(root)');
    expect(validate('42', 'true')).toEqual([]);
  });
});
