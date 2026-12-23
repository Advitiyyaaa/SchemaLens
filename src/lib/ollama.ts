const api = 'http://127.0.0.1:11434/api/';

async function request(route: 'tags' | 'generate', signal: AbortSignal, body?: object) {
  const result = await fetch(api + route, {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
    cache: 'no-store', signal
  });
  if (!result.ok) throw new Error('Ollama returned HTTP ' + result.status + '. Check the model and retry.');
  return result.json();
}

export async function localModels(signal: AbortSignal): Promise<string[]> {
  const { models } = await request('tags', signal);
  if (!Array.isArray(models)) throw new Error('Unexpected model list from Ollama.');
  return models.filter(m => typeof m?.name === 'string' && m.name && !m.remote_host &&
    !m.remote_model && !/cloud/i.test(m.name) && m.size > 0).map(m => m.name);
}

export async function explain(model: string, rule: string, signal: AbortSignal): Promise<string> {
  const data = await request('generate', signal, {
    model, stream: false, options: { temperature: 0, num_predict: 180 },
    system: `Explain the JSON error to a beginner. Give a tiny valid example. Correct the value only. Do not rename fields or change the schema. Two sentences, plain text.
Example input: Expected integer, received string.
Example answer: Quoted digits like "42" are a string in JSON. Use the whole number 42 without quotes.
Example input: Invalid email format.
Example answer: The string does not look like an email address. Try "user@example.org".
Example input: Number below the inclusive minimum.
Example answer: The number is too small. Use the minimum shown in the schema or a larger number.
Example input: A required object property is missing.
Example answer: A mandatory key is absent from the response. Add the key shown in the error path with a value matching its schema.`,
    prompt: rule
  });
  if (data?.done !== true || typeof data.response !== 'string' || !data.response.trim()) {
    throw new Error('Ollama returned no explanation. Try a different model.');
  }
  return data.response.trim();
}
