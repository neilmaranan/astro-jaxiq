<script lang="ts">
  interface Result {
    url: string;
    meta?: { title?: string };
    excerpt: string;
  }

  export let placeholder = 'Search guides...';

  let query = '';
  let results: Result[] = [];
  let open = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pagefind: any;

  async function ensurePagefind() {
    if (pagefind) return pagefind;
    const path = '/pagefind/pagefind.js';
    pagefind = await import(/* @vite-ignore */ path);
    await pagefind.init?.();
    return pagefind;
  }

  async function runSearch(value: string) {
    const q = value.trim();
    if (q.length < 2) {
      results = [];
      open = false;
      return;
    }
    try {
      const pf = await ensurePagefind();
      const search = await pf.search(q);
      const top = await Promise.all(search.slice(0, 8).map((r: any) => r.data()));
      results = top;
      open = true;
    } catch {
      results = [];
      open = false;
    }
  }

  function onInput(event: Event) {
    query = (event.target as HTMLInputElement).value;
    clearTimeout(timer);
    timer = setTimeout(() => runSearch(query), 150);
  }
</script>

<div class="header-search">
  <div class="search-input-wrapper">
    <span class="search-icon" aria-hidden="true">⌕</span>
    <input
      type="search"
      class="search-field"
      name="s"
      {placeholder}
      aria-label="Search guides"
      autocomplete="off"
      value={query}
      on:input={onInput}
      on:focus={() => query.trim().length >= 2 && (open = true)}
    />
  </div>
  {#if open && results.length > 0}
    <ul class="search-results">
      {#each results as result}
        <li>
          <a href={result.url}>{result.meta?.title || result.url}</a>
        </li>
      {/each}
    </ul>
  {/if}
</div>
