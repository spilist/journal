<script lang="ts">
  // 전역 텍스트 검색. 결과는 기존 날짜 이동·고정 노트 열기로만 닫는다.
  // 새 분류·편집·동기화 경로를 만들지 않는다.

  import { tick } from 'svelte'
  import type { Journal } from './state.svelte.ts'
  import { searchRecords, type SearchHit } from './search.ts'

  let {
    journal,
    query = $bindable(''),
    visible = false,
    onselect,
    onclose,
  }: {
    journal: Journal
    query?: string
    visible?: boolean
    onselect: (hit: SearchHit) => void
    onclose: () => void
  } = $props()

  let input: HTMLInputElement | undefined

  const result = $derived(searchRecords(Object.values(journal.records), query))

  $effect(() => {
    if (visible && input) tick().then(() => input?.focus())
  })
</script>

<svelte:window
  onkeydown={(e: KeyboardEvent) => {
    if (!visible || e.key !== 'Escape' || e.isComposing) return
    // type=search의 기본 Escape는 값을 지운다. 질의 유지를 위해 먼저 막는다.
    e.preventDefault()
    onclose()
  }}
/>

<section class="panel" id="search-panel" aria-label="저널 검색">
  <div class="head">
    <h2>찾기</h2>
    <button type="button" class="ghost" onclick={onclose}>닫기</button>
  </div>

  <form role="search" onsubmit={(e: SubmitEvent) => e.preventDefault()}>
    <input
      bind:this={input}
      bind:value={query}
      type="search"
      placeholder="본문에서 찾기"
      aria-label="저널 본문 검색"
      autocomplete="off"
      enterkeyhint="search"
    />
  </form>

  <p class="count" aria-live="polite">
    {#if query.trim() !== ''}
      {result.total}개{result.hits.length < result.total ? ` · 상위 ${result.hits.length}개 표시` : ''}
    {/if}
  </p>
  {#if query.trim() === ''}
    <p class="hint">본문에서 찾습니다.</p>
  {:else if result.total === 0}
    <p class="hint">결과가 없습니다.</p>
  {:else}
    <ul class="results">
      {#each result.hits as hit (hit.key)}
        <li>
          <button type="button" class="result" onclick={() => onselect(hit)}>
            <span class="meta">
              {#if hit.date}<time datetime={hit.date}>{hit.date}</time>{/if}
              <span>{hit.where}</span>
            </span>
            <span class="snippet">{hit.before}<mark>{hit.match}</mark>{hit.after}</span>
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  .panel {
    border: 1px solid var(--line);
    border-radius: 8px;
    padding: 0.9rem;
    background: var(--raised);
    margin-bottom: 1rem;
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    margin-bottom: 0.6rem;
  }
  .head h2 {
    margin: 0;
  }
  input {
    width: 100%;
    border: 1px solid var(--line);
    border-radius: 6px;
    background: var(--bg);
    color: var(--fg);
    padding: 0.6rem;
    font: inherit;
    font-size: 16px;
  }
  input:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 1px;
  }
  .hint,
  .count {
    color: var(--dim);
    font-size: 0.85rem;
  }
  .count {
    min-height: 1.3em;
    margin: 0.5rem 0 0;
  }
  .results {
    list-style: none;
    padding: 0;
    margin: 0.5rem 0 0;
    display: grid;
    gap: 0.5rem;
  }
  .result {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 0.3rem;
    width: 100%;
    min-height: 44px;
    text-align: left;
    white-space: normal;
  }
  .meta {
    display: flex;
    gap: 0.5rem;
    color: var(--dim);
    font-size: 0.78rem;
  }
  .meta time {
    font-variant-numeric: tabular-nums;
  }
  .snippet {
    line-height: 1.5;
    overflow-wrap: anywhere;
  }
  mark {
    background: var(--accent);
    color: var(--bg);
    border-radius: 2px;
  }
</style>
