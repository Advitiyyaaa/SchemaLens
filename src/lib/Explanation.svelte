<script lang="ts">
  import Menu from "./Menu.svelte";
  import { onMount } from 'svelte';
  import { MessageSquareText } from '@lucide/svelte';
  import { localModels, explain } from './ollama';

  let { rule, model = $bindable() }: { rule: string; model: string } = $props();
  let models = $state<string[]>([]);
  let busy = $state(false);
  let result = $state('');
  let error = $state('');
  let current: AbortController | undefined;

  function cancel() {
    current?.abort();
    current = undefined;
    busy = false;
  }

  async function run(discover: boolean) {
    cancel();
    const task = new AbortController();
    current = task;
    busy = true;
    result = error = '';
    const timer = setTimeout(() => task.abort(), discover ? 5000 : 90000);
    try {
      if (discover) {
        const names = await localModels(task.signal);
        if (current !== task) return;
        models = names;
        if (!names.includes(model)) model = names[0] ?? '';
        if (!model) error = 'No local models found. Pull a model in Ollama and retry.';
      } else {
        const text = await explain(model, rule, task.signal);
        if (current === task) result = text;
      }
    } catch (cause) {
      if (current !== task) return;
      error = task.signal.aborted ? 'Ollama timed out. Try again or use a smaller model.'
        : cause instanceof TypeError ? 'Cannot reach Ollama at 127.0.0.1:11434. Start Ollama and check browser permissions.'
        : cause instanceof Error ? cause.message : 'Unable to get an explanation.';
    } finally {
      clearTimeout(timer);
      if (current === task) cancel();
    }
  }
  onMount(() => {
    void run(true);
    return cancel;
  });
</script>

<section aria-label="Ollama explanation">
  <div class="model-header">
    <h2><MessageSquareText size={16}/> Ollama</h2>
    {#if models.length === 1}<span class="model-name">{model}</span>{/if}
  </div>
  <div class="preview">Diagnostic preview <code>{rule}</code></div>
  <div class="controls">
    {#if models.length > 1}
      <Menu compact label="Local model" options={models} value={model} disabled={busy}
        choose={i => { model = models[i]; result = error = ''; }}/>
    {/if}
    {#if busy}
      <span role="status">{models.length ? 'Generating…' : 'Finding local models…'}</span>
      <button onclick={cancel}>Cancel</button>
    {:else}
      <button class="run" onclick={() => run(!models.length)}>{models.length ? 'Generate' : 'Retry'}</button>
    {/if}
  </div>
  {#if error}<div role="alert">{error}</div>{/if}
  {#if result}<div role="status" class="answer">{result}</div>{/if}
  <small>Check AI suggestions against your schema. Your editors stay unchanged.</small>
</section>

<style>
  section { padding:16px 20px; background:var(--bar); display:grid; grid-template-columns:minmax(0,1fr); gap:12px; border-block:1px solid var(--border); overflow-wrap:anywhere }
  .model-header,h2,.controls { display:flex; gap:10px; align-items:center; flex-wrap:wrap }
  h2 { color:var(--accent) }
  .model-name {font:13px 'IBM Plex Mono',monospace; color:var(--muted); text-transform:none; overflow-wrap:anywhere}
  .controls :global(.picker) {width:210px; max-width:100%}
  .controls .run {height:36px; min-width:106px; padding:0 14px; border:none; box-shadow:none; font-size:13px}
  .controls .run:not(:focus-visible) {outline:none}
  .controls .run:hover {transform:none; opacity:.85}
  .preview { color:var(--muted); font-size:13px }
  code { display:block; margin-top:5px }
  .answer { white-space:pre-wrap; line-height:1.6; max-width:78ch }
  [role=alert] { color:var(--error) }
</style>
