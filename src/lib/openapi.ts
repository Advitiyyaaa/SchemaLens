import { parse } from 'yaml';

type Obj = Record<string, unknown>;
export type Choice = { endpoint: string; status: string; media: string; schema: unknown };
export type Spec = { version: string; choices: Choice[]; document: Obj };
export const draft2020 = 'https://json-schema.org/draft/2020-12/schema';

function object(value: unknown): Obj {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Obj : {};
}

function pointer(doc: Obj, ref: string): unknown {
  if (!ref.startsWith('#/')) throw new Error('Use local OpenAPI references. External files are never fetched.');
  let value: unknown = doc;
  for (const token of decodeURIComponent(ref.slice(2)).split('/')) {
    const key = token.replaceAll('~1', '/').replaceAll('~0', '~');
    if (value === null || typeof value !== 'object' || !Object.hasOwn(value, key)) {
      throw new Error('Missing local reference ' + ref);
    }
    value = (value as Obj)[key];
  }
  return value;
}

function resolve(doc: Obj, value: unknown) {
  let item = object(value);
  const seen = new Set<string>();
  while (typeof item.$ref === 'string') {
    if (seen.has(item.$ref)) throw new Error('Circular path or response reference.');
    seen.add(item.$ref);
    item = object(pointer(doc, item.$ref));
  }
  return item;
}

export function importSpec(text: string): Spec {
  const input = text.trim();
  let document: Obj;
  try {
    document = object(input.startsWith('{') ? JSON.parse(input) : parse(input, { maxAliasCount: 0 }));
  } catch {
    throw new Error('Check the JSON or YAML syntax. YAML aliases are unsupported.');
  }
  const version = String(document.openapi);
  if (!/^3\.[01]\.\d+$/.test(version)) throw new Error('Choose an OpenAPI 3.0 or 3.1 document.');
  const choices: Choice[] = [];
  for (const [path, raw] of Object.entries(object(document.paths))) {
    if (!path.startsWith('/')) continue;
    for (const [method, operation] of Object.entries(resolve(document, raw))) {
      if (!/^(get|put|post|delete|patch|head|options|trace)$/.test(method)) continue;
      for (const [status, response] of Object.entries(object(object(operation).responses))) {
        if (!/^(default|[1-5](?:\d\d|XX))$/.test(status)) continue;
        const content = object(resolve(document, response).content);
        for (const [media, entry] of Object.entries(content)) {
          const schema = object(entry).schema;
          if (!/^[^/]+\/(?:[^;]+\+)?json$/i.test(media.split(';')[0].trim()) || schema === undefined) continue;
          choices.push({ endpoint: method.toUpperCase() + ' ' + path, status, media, schema });
        }
      }
    }
  }
  if (!choices.length) throw new Error('No JSON response schemas found under paths → responses → content.');
  return { version, document, choices };
}

// Preserve reference edges instead of recursively expanding a potentially cyclic graph.
export function extractSchema(spec: Spec, choice: Choice): string {
  const modern = spec.version.startsWith('3.1.');
  const bucket = modern ? '$defs' : 'definitions';
  const definitions: Obj = Object.create(null);
  const ids = new Map<string, string>();

  function convert(value: unknown): unknown {
    if (typeof value === 'boolean' && modern) return value;
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid response schema.');
    const schema = { ...object(value) };
    if ('$id' in schema || '$dynamicRef' in schema) throw new Error('Scoped IDs and dynamic references are unsupported.');
    if ('$ref' in schema) {
      const ref = schema.$ref;
      if (typeof ref !== 'string') throw new Error('Invalid schema reference.');
      if (!ids.has(ref)) {
        const name = 'ref' + ids.size;
        ids.set(ref, name);
        definitions[name] = convert(pointer(spec.document, ref));
      }
      schema.$ref = '#/' + bucket + '/' + ids.get(ref);
    }
    if (!modern) {
      for (const key of ['minimum', 'maximum']) {
        const flag = key === 'minimum' ? 'exclusiveMinimum' : 'exclusiveMaximum';
        if (schema[flag] === true) {
          if (typeof schema[key] !== 'number') throw new Error('Missing ' + key + ' for ' + flag);
          schema[flag] = schema[key];
          delete schema[key];
        } else if (schema[flag] === false) delete schema[flag];
      }
    }
    for (const key of ['properties', 'patternProperties', 'dependentSchemas', '$defs', 'definitions']) {
      if (key in schema) schema[key] = Object.fromEntries(Object.entries(object(schema[key])).map(([k,v]) => [k, convert(v)]));
    }
    for (const key of ['items','contains','additionalProperties','unevaluatedProperties','unevaluatedItems','not','if','then','else','propertyNames']) {
      if (key in schema && typeof schema[key] !== 'boolean') schema[key] = convert(schema[key]);
    }
    for (const key of ['allOf','anyOf','oneOf','prefixItems']) {
      if (Array.isArray(schema[key])) schema[key] = schema[key].map(convert);
    }
    return schema;
  }
  const root = convert(choice.schema);
  const output: Obj = typeof root === 'boolean' ? { allOf: [root] } : object(root);
  if (modern) {
    const dialect = output.$schema ?? spec.document.jsonSchemaDialect;
    if (dialect && dialect !== draft2020 && dialect !== 'https://spec.openapis.org/oas/3.1/dialect/base') {
      throw new Error('This OpenAPI schema uses an unsupported JSON Schema dialect.');
    }
    output.$schema = draft2020;
  }
  if (ids.size) output[bucket] = { ...object(output[bucket]), ...definitions };
  return JSON.stringify(output, null, 2);
}
