<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { base } from '$app/paths';
  import { GitCompareArrows, Moon, Sun, FlaskConical, Play, FileUp, ChevronRight, CircleAlert, CircleCheck, BookOpen, X, ArrowUpRight } from '@lucide/svelte';
  import Validator from '$lib/check.worker.ts?worker&inline';
  import Menu from '$lib/Menu.svelte';
  import ImportPanel from '$lib/Import.svelte';
  import Compare from '$lib/Compare.svelte';
  import Regression from '$lib/Regression.svelte';
  import Explanation from '$lib/Explanation.svelte';
  import Editor from '$lib/Editor.svelte';
  import { examples, pretty } from '$lib/examples';
  import type { Issue } from '$lib/validate';
  import '@fontsource-variable/inter/index.css';
  import '@fontsource/ibm-plex-mono/latin-400.css';
  import './style.css';

  let response = $state(pretty(examples[0].response));
  let schema = $state(pretty(examples[0].schema));
  let comparing = $state(false);
  let visited = $state(false);
  let importing = $state(false);
  let applied = $state('');
  let original = $state(pretty(examples[0].schema));
  let modern = $derived.by(() => {
    try { return JSON.parse(schema)?.$schema?.includes('2020-12') === true; }
    catch { return false; }
  });

  function applySchema(next: string, label: string) {
    if (schema !== original && schema !== next && !confirm('Replace your edited schema? Your response will stay unchanged.')) return;
    schema = original = next;
    applied = label;
    importing = false;
  }

  let responseEditor: { jump(issue: Issue): void };
  let schemaEditor: { jump(issue: Issue): void };
  let issues = $state<Issue[]>([]);

  let showTests = $state(false);

  let selected = $state(-1);
  let model = $state('');
  let guide: HTMLDialogElement;
  let light = $state(true);
  let offline = $state(false);
  let running = $state(true);
  let failure = $state('');
  let canGenerate = $derived(!running && !failure && issues.every(issue => !!issue.keyword));
  let worker: Worker | undefined;
  let delay: ReturnType<typeof setTimeout>;
  let timeout: ReturnType<typeof setTimeout>;

  onMount(() => {
    offline = !navigator.onLine;
    light = localStorage.getItem('lens-theme') !== 'dark';

  });

  function stop() {
    clearTimeout(delay);
    clearTimeout(timeout);
    worker?.terminate();
  }

  onDestroy(stop);

  function run(body: string, definition: string, wait = 0) {
    stop();
    selected = -1;
    issues = [];
    running = true;
    failure = '';
    delay = setTimeout(() => {
      const current = new Validator();
      worker = current;
      function finish(result: Issue[], message = '') {
        if (worker !== current) return;
        stop();
        issues = result;
        running = false;
        failure = message;
      }
      current.onmessage = event => finish(event.data);
      current.onerror = () => finish([], 'Validation could not start. Reload and try again.');
      timeout = setTimeout(() => finish([], 'Validation timed out. Try a smaller input or a simpler schema.'), 5000);
      current.postMessage({ response: body, schema: definition });
    }, wait);
  }

  $effect(() => run(response, schema, 350));

  function example(index: number) {
    const saved = examples[index];
    if (response !== pretty(saved.response) || schema !== pretty(saved.schema)) {
      const pristine = examples.some(item => pretty(item.response) === response && pretty(item.schema) === schema);
      if (!pristine && !confirm('Replace both editors with the example?')) return;
    }
    response = pretty(saved.response);
    schema = original = pretty(saved.schema);
    applied = '';
    importing = false;
  }

  function shortcut(event: KeyboardEvent) {
    if (showTests || comparing) return;
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      run(response, schema);
    }
  }
</script>

<svelte:head><title>SchemaLens | API response validator</title></svelte:head>
<svelte:window onkeydown={shortcut} ononline={() => offline = false} onoffline={() => offline = true} />
<div class={light ? 'app light' : 'app'}>
  <header>
    <nav>
      <img src={base + '/lens.svg'} width="32" height="32" alt="" />
      <strong>Schema<span>Lens</span></strong>
      <span class="privacy" role="status">{offline ? "Offline" : "Local processing"}</span>
      <button class="switch-view" onclick={() => { visited = true; comparing = !comparing; selected = -1; }}>
        <GitCompareArrows size={16}/>{comparing ? 'Validator' : 'Compare'}
      </button>
      <button class="guide" onclick={() => guide.showModal()}><BookOpen size={17}/> Guide</button>
      <button class="theme" title="Toggle color theme" onclick={() => {
        light = !light;
        localStorage.setItem('lens-theme', light ? 'light' : 'dark');
      }}>{#if light}<Moon size={19}/>{:else}<Sun size={19}/>{/if}</button>
    </nav>
  </header>
  <dialog bind:this={guide} aria-labelledby="guide-title">
    <div class="toolbar">
      <h2 id="guide-title">Quick guide</h2>
      <button class="theme" title="Close guide" onclick={() => guide.close()}><X size={18}/></button>
    </div>
    <ol>
      <li>Paste a JSON response and its JSON Schema, or use <b>Load example</b>.</li>
      <li>Choose <b>Import OpenAPI</b>, load a local file or sample, select an endpoint, status and media type, then apply the schema. The response stays in place.</li>
      <li>Validation runs while you edit. Press Ctrl+Enter or Cmd+Enter to run it immediately.</li>
      <li>Select an issue to jump to the value. Missing keys point to the parent object.</li>
      <li>For optional hints, start Ollama on this device. Choose <b>Explain</b>, review the diagnostic and select <b>Generate</b>. Only the diagnostic and model instructions go to Ollama.</li>
      <li>Choose <b>Generate tests</b> to export Vitest or Jest checks. Use a separate response.json file to rerun them against fresh data.</li>
      <li>Use <b>Compare</b> to inspect previous and current responses or schemas. For OpenAPI files, choose the matching operation and status on both sides.</li>
      <li>To install in Chrome or Edge, use the install icon in the address bar and confirm <b>Install</b>. On iOS, use Safari’s Share menu and <b>Add to Home Screen</b>.</li>
      <li>Download your edits before refreshing. The app only remembers the theme.</li>
    </ol>
  </dialog>
  {#if visited}
    <main hidden={!comparing}><Compare {response} {schema}/></main>
  {/if}
  <main hidden={comparing}>
    <div class="actions">
      <div>
        <h1>Response Validator</h1>
        <p>Check JSON against a schema or an OpenAPI response.</p>
      </div>
      <div class="buttons">
        <button class="importer" aria-expanded={importing} onclick={() => importing = !importing}>
          <FileUp size={16}/> Import OpenAPI
        </button>
        <Menu label="Load example" options={examples.map(sample => sample.name)} choose={example}/>
        <button class="run" onclick={() => run(response, schema)}>
          <Play size={14} fill="currentColor" color="var(--accent)"/> Validate
        </button>
      </div>
    </div>
    <div hidden={!importing}>
      {#if importing || applied}
        <ImportPanel apply={applySchema} close={() => importing = false}/>
      {/if}
    </div>
    {#if applied && !importing}
      <button class="contract" onclick={() => importing = true}>
        <code>{applied}{schema !== original ? ' (edited)' : ''}</code> Change
      </button>
    {/if}
    <div class="editors">
      <Editor title="API response" kind="response" bind:value={response} bind:this={responseEditor} {issues}/>
      <Editor title="JSON Schema" kind="schema" bind:value={schema} bind:this={schemaEditor} {issues}/>
    </div>
    <section class="panel results">
      <div class="toolbar">
        <h2>Validation results</h2>
        <span class={issues.length || failure ? 'status bad' : 'status'} role="status">
          {#if running}Checking…
          {:else if failure}Stopped
          {:else if issues.length}<CircleAlert size={14}/>{issues.length} {issues.length === 1 ? 'issue' : 'issues'}
          {:else}<CircleCheck size={14}/> Valid{/if}
        </span>
        <small>JSON Schema · {modern ? '2020-12' : 'Draft 7'}</small>
        <button class="tests" disabled={!canGenerate} title={canGenerate ? 'Export Vitest or Jest checks' : 'Wait for validation or fix JSON and schema errors'}
          onclick={() => showTests = true}><FlaskConical size={15}/> Generate tests</button>
      </div>
      {#each issues as issue, index}
        <div class="result">
        <button class="row" onclick={() => (issue.source === 'response' ? responseEditor : schemaEditor).jump(issue)}>
          <CircleAlert size={16} color="var(--error)"/>
          <code>{issue.path}</code>
          <span>{issue.message === 'Value must be integer' ? 'Expected an integer' :
            issue.message === 'Value must match format "email"' ? 'Expected an email address' :
            issue.message}</span>
          <small>Line {issue.line}</small>
          <ChevronRight size={16}/>
        </button>
        {#if issue.rule}
          <button class="explain" aria-label={'Explain ' + issue.path} aria-expanded={selected === index}
            onclick={() => selected = selected === index ? -1 : index}>
            {selected === index ? 'Close' : 'Explain'}{#if selected !== index}<ArrowUpRight size={14}/>{/if}
          </button>
        {/if}
        </div>
        {#if selected === index && issue.rule}
          <Explanation rule={issue.rule} bind:model />
        {/if}
      {/each}
      {#if failure}<p role="alert">{failure}</p>
      {:else if !running && !issues.length}<p>The response matches the schema.</p>{/if}
    </section>
  </main>
  {#if showTests && canGenerate}
    <Regression {schema} {response} {issues} contract={schema === original ? applied : ''} dismiss={() => showTests = false}/>
  {/if}
</div>
