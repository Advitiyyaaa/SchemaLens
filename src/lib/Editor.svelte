<script lang="ts">
  import { onMount } from 'svelte';
  import { EditorView, lineNumbers, keymap, highlightActiveLine, Decoration } from '@codemirror/view';
  import { Compartment } from '@codemirror/state';
  import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
  import { syntaxHighlighting, HighlightStyle, bracketMatching } from '@codemirror/language';
  import { tags } from '@lezer/highlight';
  import { json } from '@codemirror/lang-json';
  import { Upload, AlignLeft, Copy, Check, Download } from '@lucide/svelte';
  import type { Issue } from './validate';
  import { pretty } from './examples';

  interface Props { filename?: string; title: string; value: string; kind: Issue['source']; issues: Issue[] }
  let { title, value = $bindable(), kind, issues, filename = kind }: Props = $props();
  let container: HTMLDivElement;
  let input: HTMLInputElement;
  let editor = $state.raw<EditorView>();
  let copied = $state(false);
  let notice = $state('');
  const marks = new Compartment();

  onMount(() => {
    editor = new EditorView({
      parent: container,
      doc: value,
      extensions: [
        json(), lineNumbers(), history(), bracketMatching(), highlightActiveLine(),
        keymap.of([...defaultKeymap, ...historyKeymap]),
        EditorView.contentAttributes.of({ 'aria-label': title, spellcheck: 'false' }),
        syntaxHighlighting(HighlightStyle.define([
          { tag: tags.propertyName, color: 'var(--key)' },
          { tag: tags.string, color: 'var(--string)' },
          { tag: tags.number, color: 'var(--number)' },
          { tag: [tags.bool, tags.null], color: 'var(--bool)' }
        ])),
        marks.of([]),
        EditorView.updateListener.of(update => {
          if (update.docChanged) {
            value = update.state.doc.toString();
            notice = '';
          }
        })
      ]
    });
    return () => editor?.destroy();
  });

  $effect(() => {
    if (!(editor && value !== editor.state.doc.toString())) return;
    editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: value } });
  });

  $effect(() => {
    if (!(editor)) return;
    const lines = new Set(issues.filter(issue => issue.source === kind).map(issue => issue.line));
    const decorations = [...lines].filter(line => line <= editor!.state.doc.lines)
      .map(line => Decoration.line({ class: 'problem' }).range(editor!.state.doc.line(line).from));
    editor.dispatch({ effects: marks.reconfigure(EditorView.decorations.of(Decoration.set(decorations, true))) });
  });

  export function jump(issue: Issue) {
    editor?.focus();
    editor?.dispatch({ selection: { anchor: issue.from, head: issue.to }, scrollIntoView: true });
  }

  function format() {
    try { value = pretty(JSON.parse(value)); }
    catch { notice = 'Fix the JSON syntax before formatting.'; }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      copied = true;
      setTimeout(() => copied = false, 1400);
    } catch { notice = 'Clipboard unavailable. Select the text and copy it manually.'; }
  }

  async function load() {
    const file = input.files?.[0];
    if (!file) return;
    input.value = '';
    try { value = (await file.text()).replace(/\r\n?/g, '\n'); }
    catch { notice = 'Could not read this file.'; }
  }

  function download() {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([value], { type: 'application/json' }));
    link.download = filename + '.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
</script>

<section class="panel">
  <div class="toolbar">
    <span class="lights" aria-hidden="true"></span>
    <h2 aria-label={title}>{filename}.json</h2>
    <div class="tools">
      <input hidden type="file" accept=".json,application/json" bind:this={input} onchange={load} />
      <button title={'Import ' + title} onclick={() => input.click()}><Upload size={16}/></button>
      <button title={'Format ' + title} onclick={format}><AlignLeft size={17}/></button>
      <button title={'Copy ' + title} onclick={copy}>{#if copied}<Check size={16}/>{:else}<Copy size={16}/>{/if}</button>
      <button title={'Download ' + title} onclick={download}><Download size={16}/></button>
    </div>
  </div>
  <div class="editor" bind:this={container}></div>
  {#if notice}<div class="notice" role="alert">{notice}</div>{/if}
</section>
