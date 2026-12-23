import { compare } from './compare';
import { validate } from './validate';

self.onmessage = ({ data }) => {
  if (data.mode) {
    try {
      self.postMessage({ changes: compare(data.previous, data.current, data.mode) });
    } catch (error) {
      self.postMessage({ error: error instanceof Error ? error.message : 'Unable to compare' });
    }
    return;
  }
  self.postMessage(validate(data.response, data.schema));
};
