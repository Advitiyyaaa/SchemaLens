import Ajv, { type AnySchema } from 'ajv';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { parse } from 'json-source-map';

export type Issue = {
  source: 'response' | 'schema';
  path: string;
  message: string;
  rule?: string;
  keyword?: string;
  line: number;
  from: number;
  to: number;
};

function describeRule(keyword: string, params: Record<string, unknown>, first: string) {
  const actual = first === '"' ? 'string' : first === '[' ? 'array' : first === '{' ? 'object'
    : first === 'n' ? 'null' : first === 't' || first === 'f' ? 'boolean' : 'number';
  if (keyword === 'type' && typeof params.type === 'string' &&
      /^(integer|string|boolean|null|object|array|number)$/.test(params.type)) {
    return 'Expected ' + params.type + ', received ' + actual + '.';
  }
  if (keyword === 'format' && typeof params.format === 'string' &&
      /^(email|date|date-time|time|uuid|uri|hostname|ipv4|ipv6)$/.test(params.format)) {
    return 'Invalid ' + params.format + ' format.';
  }
  if (keyword === 'required') return 'A required object property is missing.';
  if (keyword === 'minimum') return 'Number below the inclusive minimum.';
  if (keyword === 'maximum') return 'Number above the inclusive maximum.';
  if (keyword === 'maxLength') return 'The string is too long. Shorten the text to the allowed character count.';
  if (keyword === 'minLength') return 'The string is too short. Add characters to meet the minimum length.';
  // Unknown rules stay in the deterministic results until we have a safe diagnostic.
  return undefined;
}

export function compileSchema(definition: AnySchema) {
  const Engine = definition && typeof definition === 'object' &&
    definition.$schema?.includes('2020-12') ? Ajv2020 : Ajv;
  const ajv = new Engine({ allErrors: true, strict: false, ownProperties: true });
  addFormats(ajv);
  const check = ajv.compile(definition);

  if ('$async' in check) throw new Error('Async schemas are not supported.');
  return check;
}

export function validate(response: string, schema: string): Issue[] {
  let source: Issue['source'] = 'schema';
  try {
    const definition: AnySchema = JSON.parse(schema);
    const check = compileSchema(definition);

    source = 'response';
    // Parse strict JSON first, then map JSON pointers to editor offsets.
    const data = JSON.parse(response);
    const { pointers } = parse(response);
    if (check(data)) return [];
    return (check.errors ?? []).map(error => {
      const location = pointers[error.instancePath] ?? pointers[''];
      const missing = error.keyword === 'required';
      const path = missing
        ? error.instancePath + '/' + error.params.missingProperty.replaceAll('~', '~0').replaceAll('/', '~1')
        : error.instancePath;
      return {
        source: 'response' as const,
        keyword: error.keyword,
        // Construct a short diagnostic without paths, property names or values.
        rule: describeRule(error.keyword, error.params, response[location.value.pos]),
        path: path || '(root)',
        message: missing ? 'Required field is missing' : 'Value ' + error.message,
        line: location.value.line + 1,
        from: location.value.pos,
        to: missing ? location.value.pos + 1 : location.valueEnd.pos
      };
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Validation failed';
    const input = source === 'response' ? response : schema;
    const from = Math.min(Number(message.match(/position (\d+)/)?.[1] ?? 0), input.length);
    return [{
      source, path: source === 'schema' ? 'Schema' : 'Response', message,
      line: input.slice(0, from).split('\n').length, from, to: Math.min(input.length, from + 1)
    }];
  }
}
