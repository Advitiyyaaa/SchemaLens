<script lang="ts">
  import { onMount } from 'svelte';
  import { Copy, Download, X } from '@lucide/svelte';
  import type { Issue } from './validate';
  import { generate, type Framework } from './regression';

  let { schema, response, issues, contract, dismiss }: {
    schema: string; response: string; issues: Issue[]; contract: string; dismiss: () => void
  } = $props();
  let dialog: HTMLDialogElement;
  let framework = $state<Framework>('Vitest');
  let external = $state(false);
  let notice = $state('');
  let suite = $derived(generate(framework, response, schema, issues, external, contract));
  onMount(() => dialog.showModal());

  function save(name: string, content: string, type: string) {
    const link = document.createElement('a');
    link.download = name;
    link.href = URL.createObjectURL(new Blob([content], { type }));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(suite.code);
      notice = 'Test code copied.';
    } catch { notice = 'Clipboard unavailable. Select and copy the preview manually.'; }
  }
</script>

<dialog bind:this={dialog} aria-labelledby="suite-title" onclose={dismiss}>
  <div class="toolbar">
    <h2 id="suite-title">Generate regression tests</h2>
    <button class="theme" title="Close tests" onclick={() => dialog.close()}><X size={18}/></button>
  </div>
  <div class="content">
    <div class="controls">
      <div class="switch">
        {#each ['Vitest','Jest'] as option}
          <button aria-pressed={framework === option} onclick={() => { framework = option as Framework; notice = ''; }}>{option}</button>
        {/each}
      </div>
      <label><input type="checkbox" bind:checked={external} onchange={() => notice = ''}/> Separate response.json</label>
    </div>
    <p class="summary"><b>{suite.count} {suite.count === 1 ? 'test' : 'tests'}</b>
      {#if issues.length} · Expected to fail until the response matches the schema.
      {:else} · The current response matches the schema.{/if}
    </p>
    <div class="file">
      <div class="filename"><code>{suite.name}</code>
        <button onclick={copy}><Copy size={15}/> Copy code</button>
      </div>
      <textarea readonly spellcheck="false" aria-label="Generated code" value={suite.code}></textarea>
    </div>
    <small>{external ? 'Save response.json beside the test. Replace it with fresh API output before rerunning.' : 'The test includes the current response and schema. Replace the fixture to test later responses.'}
      Remove secrets before sharing.</small>
    <div class="controls footer">
      <span role="status">{notice}</span>
      {#if external}
        <button class="fixture" onclick={() => save('response.json',response,'application/json')}>Save response.json</button>
      {/if}
      <button class="run" onclick={() => save(suite.name,suite.code,'text/javascript')}><Download size={16}/> Download test</button>
    </div>
  </div>
</dialog>

<style>
  dialog {width:min(760px,94vw); max-height:90dvh; overflow:auto}
  .content {padding:20px; display:grid; grid-template-columns:minmax(0,1fr); gap:16px}
  .controls,.switch,.filename,label {display:flex; align-items:center; gap:10px}
  .controls {justify-content:space-between; flex-wrap:wrap}
  .switch,.file {border:2px solid var(--border)}
  .switch {gap:0}
  .switch button,.fixture {padding:9px 18px; font-weight:600}
  .switch button[aria-pressed=true] {background:var(--text); color:var(--surface)}
  label {font-size:13px; cursor:pointer; gap:6px}
  input {accent-color:var(--text)}
  .summary {line-height:1.6}
  .filename {justify-content:space-between; border-bottom:1px solid var(--border); background:var(--bar); padding:9px 12px}
  .filename button {font-weight:600; font-size:13px; padding:5px}
  textarea {display:block; background:var(--surface); color:var(--text); border:none; width:100%; height:34dvh; resize:vertical; font:13px/1.65 'IBM Plex Mono',monospace; max-height:34dvh; overflow:auto; white-space:pre-wrap; overflow-wrap:anywhere; padding:14px; margin:0}
  small {line-height:1.55}
  .footer span {margin-right:auto; color:var(--accent)}
  .footer .fixture {border:1px solid var(--border)}
  @media(max-width:550px){
    .content {padding:12px; gap:12px}
    .footer button {width:100%}
    .filename {padding:6px}
    .filename button {gap:4px}
  }
</style>
