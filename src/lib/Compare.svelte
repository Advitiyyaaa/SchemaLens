<script lang="ts">
  import { ArrowLeftRight, FileUp, ArrowDownToLine } from '@lucide/svelte';
  import Editor from './Editor.svelte';
  import ImportPanel from './Import.svelte';
  import WorkerCheck from './check.worker.ts?worker&inline';
  import type { Change, Mode } from './compare';
  import { pretty } from './examples';

  let { response, schema }: { response: string; schema: string } = $props();
  const samples = {
    Schemas: [
      { type:'object', required:['id','name'], properties:{ id:{type:'integer'}, name:{type:'string'}, email:{type:'string'} } },
      { type:'object', required:['id','email'], properties:{ id:{type:'string'}, email:{type:'string'}, active:{type:'boolean'} } }
    ],
    Responses: [
      {id:1042, name:'Maya Chen', email:'maya@example.com'},
      {id:'1042', email:'maya@example.com', active:true}
    ]
  };
  const modes: Mode[] = ['Schemas','Responses'];
  let mode = $state<Mode>('Schemas');
  const docs = $state({ Schemas:samples.Schemas.map(pretty), Responses:samples.Responses.map(pretty) });
  let labels = $state(['','']);
  let originals = $state(['','']);
  let importing = $state(-1);
  let filter = $state('All');
  let changes = $state.raw<Change[]>([]);
  let error = $state('');
  let waiting = $state(true);
  const visible = $derived(changes.filter(c => filter === 'All' || c.risk === filter));

  function replace(i:number, text:string, label = '') {
    const previous = docs[mode][i];
    if (previous !== text && previous !== pretty(samples[mode][i]) && (mode !== 'Schemas' || previous !== originals[i]) &&
        !confirm('Replace the ' + (i ? 'current' : 'previous') + ' editor?')) return;
    docs[mode][i] = text;
    if (mode === 'Schemas') {
      labels[i] = label;
      originals[i] = text;
    }
    importing = -1;
  }

  function swap() {
    docs[mode].reverse();
    if (mode === 'Schemas') {
      labels.reverse();
      originals.reverse();
    }
    importing = -1;
  }

  $effect(() => {
    const [previous,current] = docs[mode];
    const payload = { previous, current, mode };
    waiting = true;
    changes = [];
    error = '';
    filter = 'All';
    let worker: Worker | undefined;
    let timeout: ReturnType<typeof setTimeout>;
    function finish(rows: Change[], message = '') {
      clearTimeout(timeout);
      worker?.terminate();
      changes = rows;
      error = message;
      waiting = false;
    }
    const delay = setTimeout(() => {
      worker = new WorkerCheck();
      worker.onmessage = event => finish(event.data.changes ?? [], event.data.error);
      worker.onerror = () => finish([], 'Unable to start comparison.');
      timeout = setTimeout(() => finish([], 'Comparison timed out. Try a smaller section.'),5000);
      worker.postMessage(payload);
    },300);
    return () => {
      clearTimeout(delay);
      clearTimeout(timeout);
      worker?.terminate();
    };
  });
</script>

<div class="actions">
  <div>
    <h1>Compare versions</h1>
    <p>{mode === 'Schemas' ? 'Check changes that could break API clients.' : 'Compare sample values and structure by array index.'}</p>
  </div>
  <div class="modes">
    {#each modes as option}
      <button aria-pressed={mode === option} onclick={() => { mode = option; importing = -1; }}>{option}</button>
    {/each}
    <button class="swap" title="Swap versions" onclick={swap}><ArrowLeftRight size={16}/> Swap</button>
  </div>
</div>
{#if importing >= 0}
  {#key importing}
    <ImportPanel apply={(text,label) => replace(importing,text,label)} close={() => importing = -1}/>
  {/key}
{/if}
{#key mode}
  <div class="editors">
    {#each ['Previous','Current'] as side,i}
      <div class="side">
        <div class="side-head">
          <h2>{side}</h2>
          <button onclick={() => replace(i,mode === 'Schemas' ? schema : response)} aria-label={'Use validator for ' + side}>
            <ArrowDownToLine size={15}/> Use validator
          </button>
          {#if mode === 'Schemas'}
            <button aria-label={'OpenAPI for ' + side} aria-expanded={importing === i}
              onclick={() => importing = importing === i ? -1 : i}><FileUp size={15}/> OpenAPI</button>
          {/if}
        </div>
        {#if mode === 'Schemas' && labels[i]}
          <small>{labels[i]}{docs[mode][i] !== originals[i] ? ' (edited)' : ''}</small>
        {/if}
        <Editor title={side + ' ' + (mode === 'Schemas' ? 'schema' : 'response')} filename={side.toLowerCase()}
          kind={mode === 'Schemas' ? 'schema' : 'response'} bind:value={docs[mode][i]} issues={[]}/>
      </div>
    {/each}
  </div>
{/key}
<section class="panel results">
  <div class="toolbar">
    <h2>Changes</h2>
    {#if waiting}<span role="status">Comparing…</span>
    {:else if !error}
      {#each (mode === 'Schemas' ? ['All','Breaking','Review','Info'] : ['All','Review','Info']) as key}
        <button aria-pressed={filter === key} onclick={() => filter = key}>
          {key} {key === 'All' ? changes.length : changes.filter(c => c.risk === key).length}
        </button>
      {/each}
    {/if}
  </div>
  {#if error}<p role="alert">{error}</p>
  {:else if !waiting}
    {#each visible as change}
      <div class="diff">
        <b class={change.risk === 'Breaking' ? 'warn' : ''}>{change.risk}</b>
        <code>{change.path}</code>
        <span>{change.reason}</span>
        <div class="values"><span>{change.before}</span> → <span>{change.after}</span></div>
      </div>
    {:else}
      <p role="status">{changes.length ? 'No changes in this category.' : 'No differences detected by these checks.'}</p>
    {/each}
  {/if}
</section>
<p class="hint">{mode === 'Schemas'
  ? 'Breaking flags risks for existing response consumers. Review complex constraints manually. Descriptions and examples are ignored.'
  : 'A missing value in a sample can be optional. Use Schemas to check contract changes.'}</p>

<style>
  .modes,.side-head {display:flex;align-items:center}
  .modes button,.toolbar button,.side-head button {font-weight:600; font-size:13px; padding:8px 10px}
  .modes button {background:var(--surface);border:2px solid var(--border);height:40px; padding:0 14px}
  .modes button+button {border-left:none}
  .modes button.swap {margin-left:16px; border:2px solid var(--border); box-shadow:var(--shadow) var(--shadow) var(--border)}
  .modes button[aria-pressed=true],.toolbar button[aria-pressed=true] {background:var(--text);color:var(--bg)}
  .side {min-width:0}
  .side-head {margin-bottom:8px}
  .side-head h2 {margin-right:auto; font-size:16px}
  .side small {display:block; margin-bottom:10px; overflow-wrap:anywhere}
  .toolbar {flex-wrap:wrap; height:auto; min-height:49px; padding-block:7px;gap:4px}
  .toolbar h2 {margin-right:auto}
  .diff {display:grid;grid-template-columns:85px minmax(110px,1fr) 1fr 1.2fr; padding:14px 16px;gap:12px; align-items:center; overflow-wrap:anywhere}
  .diff+.diff {border-top:1px solid var(--line)}
  b {color:var(--muted); font-size:12px}
  .warn,[role=alert] {color:var(--error)}
  .values {font:13px 'IBM Plex Mono', monospace}
  .hint {color:var(--muted); margin:18px 0; line-height:1.55}
  @media(max-width:850px){
    .diff {grid-template-columns:76px 1fr; gap:6px}
    .diff>span,.values {grid-column:2}
    .toolbar h2 {width:100%;padding:4px 0}
    .toolbar button,.side-head button {font-size:12px; padding:7px 5px; gap:4px}
    .modes button {padding:0 10px}
    .modes button.swap {margin-left:8px}
  }
  @media(max-width:380px){.side-head :global(svg),.modes :global(svg) {display:none}}
</style>
