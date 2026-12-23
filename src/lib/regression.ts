import type { Issue } from './validate';

export type Framework = 'Vitest' | 'Jest';

export function checks(issues: Issue[]) {
  const unique = new Set<string>();
  for (const issue of issues) {
    if (!issue.keyword) throw new Error('Fix the JSON or schema first.');
    unique.add(JSON.stringify([issue.path, issue.keyword]));
  }
  return [...unique].map(pair => JSON.parse(pair) as [string, string]);
}

// Serialize input as data even for quotes, template literals and "__proto__" keys.
function literal(text: string) {
  return JSON.stringify(text).replaceAll('<', '\\u003c').replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029');
}

export function generate(framework: Framework, response: string, schema: string,
    issues: Issue[], external: boolean, contract: string) {
  const vitest = framework === 'Vitest';
  const modern = JSON.parse(schema)?.$schema?.includes('2020-12');
  const engine = modern ? 'ajv/dist/2020.js' : 'ajv';
  const name = vitest ? 'response.test.mjs' : 'response.test.cjs';
  const install = 'npm install -D ' + (vitest ? 'vitest' : 'jest') + ' ajv@8 ajv-formats';
  const run = 'npx ' + (vitest ? 'vitest run ' : 'jest --runInBand ') + name;
  const targets = checks(issues);
  const lines = [
    '// SchemaLens | ' + framework,
    '// ' + install,
    '// ' + run,
    vitest ? "import { test, expect } from 'vitest';" : "const { test, expect } = require('@jest/globals');",
    vitest ? "import Ajv from '" + engine + "';" : "const Ajv = require('" + engine + "');",
    vitest ? "import addFormats from 'ajv-formats';" : "const addFormats = require('ajv-formats');",
    '',
    'const schema = JSON.parse(' + literal(schema) + ');',
    '// Replace the fixture with fresh API output to check future changes.'
  ];
  if (external) {
    if (vitest) lines.push("import { readFileSync } from 'node:fs';",
      "const response = JSON.parse(readFileSync(new URL('./response.json', import.meta.url), 'utf8'));");
    else lines.push("const response = JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, 'response.json'), 'utf8'));");
  } else lines.push('const response = JSON.parse(' + literal(response) + ');');
  lines.push('',
    'const ajv = new Ajv({ allErrors: true, strict: false, ownProperties: true });',
    'addFormats(ajv);',
    'const validate = ajv.compile(schema);',
    "if ('$async' in validate) throw new Error('Async schemas are unsupported');",
    'const valid = validate(response);',
    'const failures = (validate.errors ?? []).map(error => {',
    "  const suffix = error.keyword === 'required'",
    "    ? '/' + error.params.missingProperty.replaceAll('~', '~0').replaceAll('/', '~1') : '';",
    "  return [(error.instancePath + suffix) || '(root)', error.keyword];",
    '});', '',
    'test(' + literal((contract || 'API response') + ' matches the schema') + ', () => {',
    '  expect(failures).toEqual([]);',
    '  expect(valid).toBe(true);',
    '});');
  for (const [path, keyword] of targets) {
    lines.push('', 'test(' + literal(path + ' satisfies ' + keyword) + ', () => {',
      '  expect(failures).not.toContainEqual([' + literal(path) + ', ' + literal(keyword) + ']);', '});');
  }
  return { name, install, run, count: targets.length + 1, code: lines.join('\n') + '\n' };
}
