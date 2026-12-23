<script lang="ts">
  import { Check, ChevronDown } from '@lucide/svelte';

  let { label, options, value, choose, disabled = false, compact = false }: {
    label: string; disabled?: boolean; compact?: boolean; options: string[]; value?: string; choose: (index: number) => void
  } = $props();
  let trigger: HTMLButtonElement;
  let list: HTMLDivElement;
  let expanded = $state(false);
  let prefix = '';
  let last = 0;

  function focus(index: number) {
    const items = list.querySelectorAll('button');
    items[(index + items.length) % items.length]?.focus({ preventScroll: true });
    const item = items[(index + items.length) % items.length];
    if (item && item.offsetTop < list.scrollTop) list.scrollTop = item.offsetTop;
    if (item && item.offsetTop + item.offsetHeight > list.scrollTop + list.clientHeight)
      list.scrollTop = item.offsetTop + item.offsetHeight - list.clientHeight;
  }
  function close() {
    list?.hidePopover();
    expanded = false;
  }
  function position() {
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const width = Math.min(innerWidth - 28, compact ? rect.width : Math.max(rect.width, value ? 270 : 204));
    const down = innerHeight - rect.bottom;
    const above = down < Math.min(200, options.length * 40 + 22) && rect.top > down;
    list.style.width = width + 'px';
    list.style.maxHeight = Math.min(320, (above ? rect.top : down) - 22) + 'px';
    list.style.left = Math.max(10, Math.min(rect.left, innerWidth - width - 14)) + 'px';
    list.style.top = above ? 'auto' : rect.bottom + 8 + 'px';
    list.style.bottom = above ? innerHeight - rect.top + 8 + 'px' : 'auto';
  }
  function track() {
    if (!expanded) return;
    const rect = trigger.getBoundingClientRect();
    if (rect.bottom <= 0 || rect.top >= innerHeight) close();
    else position();
  }
  function show(index: number) {
    position();
    list.showPopover();
    expanded = true;
    prefix = '';
    focus(index);
  }
  function keys(e: KeyboardEvent) {
    const index = Array.from(list.querySelectorAll('button')).indexOf(e.target as HTMLButtonElement);
    if (e.key === 'Tab') { close(); trigger.focus(); return; }
    if (e.key === 'Escape') { close(); trigger.focus(); e.preventDefault(); return; }
    if (e.key === 'ArrowDown') focus(index + 1);
    else if (e.key === 'ArrowUp') focus(index - 1);
    else if (e.key === 'Home') focus(0);
    else if (e.key === 'End') focus(-1);
    else if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey) {
      prefix = (Date.now() - last > 650 ? '' : prefix) + e.key.toLowerCase();
      last = Date.now();
      const match = options.findIndex(item => item.toLowerCase().startsWith(prefix));
      if (match >= 0) focus(match);
    } else return;
    e.preventDefault();
  }
</script>

<svelte:window onresize={track} onscroll={track}/>
<div class={compact ? "picker compact" : "picker"}>
  <button bind:this={trigger} class="trigger" aria-label={value ? label + ', ' + value : label}
    aria-haspopup="menu" aria-expanded={expanded} disabled={disabled || !options.length}
    onclick={() => expanded ? close() : show(Math.max(0,options.indexOf(value ?? '')))}
    onkeydown={e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        show(e.key === 'ArrowDown' ? 0 : -1);
      }
    }}>
    <span>{value ?? label}</span><ChevronDown size={16}/>
  </button>
  <div bind:this={list} class="list" popover="auto" role="menu" tabindex="-1" aria-label={label}
    ontoggle={() => expanded = list.matches(':popover-open')} onkeydown={keys}>
    {#each options as option, i}
      <button role="menuitem" tabindex="-1" onclick={() => { close(); trigger.focus(); choose(i); }}>
        {option}{#if value === option}<Check size={15}/>{/if}
      </button>
    {/each}
  </div>
</div>

<style>
  .picker { min-width:0 }
  .picker .trigger,.list {
    border:2px solid var(--border); background:var(--surface); color:var(--text);
    box-shadow:var(--shadow) var(--shadow) var(--border)
  }
  .picker .trigger { padding:0 15px; width:100%; height:42px; justify-content:space-between; font-weight:650; gap:14px }
  span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap }
  .picker :global(svg) { flex:none }
  [aria-expanded=true] :global(svg) { transform:rotate(180deg) }
  .list { margin:0; padding:5px; overflow:auto; overscroll-behavior:contain; scrollbar-width:thin }
  .list button { width:100%; text-align:left; justify-content:space-between; min-height:40px; padding:9px 11px; overflow-wrap:anywhere; font-size:14px; font-weight:500 }
  .list button:focus,.list button:hover { color:var(--surface); background:var(--text); outline:none }
  .list:has(button:hover) button:focus:not(:hover) { color:var(--text); background:var(--surface) }
  @media(max-width:600px){.picker .trigger { padding:0 10px; gap:5px; font-size:13px }}
  .compact .trigger,.compact .list {box-shadow:none; border:1px solid var(--border)}
  .compact .trigger {height:36px; padding:0 11px; font-size:13px; font-weight:500}
  .compact .list {padding:3px}
  .compact .list button {padding:7px 8px; min-height:32px; font-size:13px; font-weight:450}
  .compact .list button:is(:hover,:focus) {background:var(--hover); color:var(--text)}
  .compact .list button:focus-visible {outline:1px solid var(--accent); outline-offset:-1px}
  .compact .list :global(svg) {color:var(--accent)}
</style>
