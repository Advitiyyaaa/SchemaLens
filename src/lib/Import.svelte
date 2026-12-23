<script lang="ts">
  import { onDestroy } from 'svelte';
  import { Upload, X } from '@lucide/svelte';
  import OpenAPIWorker from './openapi.worker.ts?worker&inline';
  import Menu from './Menu.svelte';
  import type { Choice } from './openapi';
  import { base } from '$app/paths';

  let { apply, close }: { apply: (schema: string, name: string) => void; close: () => void } = $props();
  let input: HTMLInputElement;
  let worker: Worker | undefined;
  let timer: ReturnType<typeof setTimeout>;
  let busy = $state(false);
  let error = $state('');
  let source = $state('');
  let choices = $state.raw<Omit<Choice,'schema'>[]>([]);
  let index = $state(0);
  let chosen = $derived(choices[index]);
  let endpoints = $derived([...new Set(choices.map(c => c.endpoint))]);
  let variants = $derived(choices.filter(c => c.endpoint === chosen?.endpoint));
  let statuses = $derived([...new Set(variants.map(c => c.status))]);
  let media = $derived(variants.filter(c => c.status === chosen?.status).map(c => c.media));

  function stop() {
    clearTimeout(timer);
    worker?.terminate();
    worker = undefined;
  }
  onDestroy(stop);
  function fail(message: string) {
    stop();
    error = message;
    busy = false;
    choices = [];
  }
  function send(payload: {text: string} | {index: number}) {
    busy = true;
    error = '';
    timer = setTimeout(() => fail('Parsing timed out. Try a smaller specification.'), 5000);
    worker?.postMessage(payload);
  }
  async function load(file?: File) {
    if (busy) return;
    stop();
    choices = [];
    busy = true;
    error = '';
    index = 0;
    if (file && file.size > 5 * 1024 * 1024) return fail('Choose a specification smaller than 5 MB.');
    const current = new OpenAPIWorker();
    worker = current;
    current.onerror = () => fail('Unable to start the OpenAPI importer.');
    current.onmessage = ({ data }) => {
      if (worker !== current) return;
      clearTimeout(timer);
      busy = false;
      if (data.error) error = data.error;
      else if (data.choices) {
        source = (file?.name ?? 'sample-api.yaml') + ' · OpenAPI ' + data.version;
        choices = data.choices;
      } else {
        const c = choices[data.index];
        apply(data.schema, c.endpoint + ' · ' + c.status + ' · ' + c.media);
      }
    };
    try {
      const text = file ? await file.text() : await (await fetch(base + '/sample-api.yaml')).text();
      if (worker === current) send({ text });
    } catch {
      if (worker === current) fail('Unable to read the specification.');
    }
  }
</script>

<section aria-label="OpenAPI import">
  <div class="head">
    <h2>OpenAPI</h2>
    <small>{choices.length ? source : '3.0 / 3.1 · JSON or YAML · up to 5 MB'}</small>
    <button title="Close OpenAPI" onclick={close}><X size={18}/></button>
  </div>
  <div class="imports">
    <input type="file" hidden bind:this={input} accept=".yaml,.yml,.json" aria-label="OpenAPI file"
      onchange={() => { const file = input.files?.[0]; input.value = ''; if (file) void load(file); }} />
    <button class="upload" disabled={busy} onclick={() => input.click()}><Upload size={15}/>{choices.length ? 'Change file' : 'Choose file'}</button>
    <button class="sample" disabled={busy} onclick={() => load()}>Try sample</button>
    {#if busy}<span role="status">Reading…</span>{/if}
  </div>
  {#if chosen}
    <div class="fields">
      <div>Endpoint
        <Menu label="Endpoint" value={chosen.endpoint} options={endpoints}
          choose={i => index = choices.findIndex(c => c.endpoint === endpoints[i])}/>
      </div>
      <div>Status
        <Menu label="Status" value={chosen.status} options={statuses}
          choose={i => index = choices.findIndex(c => c.endpoint === chosen.endpoint && c.status === statuses[i])}/>
      </div>
      <div>Media type
        <Menu label="Media type" value={chosen.media} options={media}
          choose={i => index = choices.findIndex(c => c.endpoint === chosen.endpoint && c.status === chosen.status && c.media === media[i])}/>
      </div>
      <button disabled={busy} class="run" onclick={() => send({ index })}>Apply schema</button>
    </div>
  {/if}
  {#if error}<p role="alert">{error}</p>{/if}
</section>

<style>
  section { background:var(--surface); padding:18px; border:2px solid var(--border); margin-bottom:24px; box-shadow:var(--shadow) var(--shadow) var(--border) }
  .imports,.head {display:flex; gap:16px; align-items:center}
  small {overflow-wrap:anywhere}
  .head button {margin-left:auto; min-width:28px; height:28px}
  .imports {margin-top:10px; flex-wrap:wrap}
  .imports button {font-weight:600; font-size:13px; padding:8px}
  .imports .upload {border:1px solid var(--border)}
  .sample {color:var(--accent)}
  .fields {display:grid; gap:16px; grid-template-columns:minmax(0,2fr) 120px minmax(0,1.4fr) auto; align-items:end; margin-top:18px}
  .fields>div {display:grid; gap:7px; min-width:0; font-size:13px; font-weight:550}
  p {margin-top:14px; color:var(--error); overflow-wrap:anywhere}
  button:disabled {opacity:.6; cursor:wait}
  @media(max-width:820px){.fields{grid-template-columns:minmax(0,1fr) 98px}.fields>div:last-of-type,.run {grid-column:1/-1}}
  @media(max-width:500px){.fields{grid-template-columns:minmax(0,1fr)}section{padding:12px}}
</style>
