import { importSpec, extractSchema, type Spec } from './openapi';

let spec: Spec;
self.onmessage = ({ data }) => {
  try {
    if (typeof data.text === 'string') {
      spec = importSpec(data.text);
      self.postMessage({ version: spec.version, choices: spec.choices.map(({endpoint,status,media}) => ({ endpoint,status,media })) });
    } else {
      self.postMessage({ schema: extractSchema(spec, spec.choices[data.index]), index: data.index });
    }
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'Unable to read this schema.' });
  }
};
