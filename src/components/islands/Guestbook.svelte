<script lang="ts">
  import { onMount } from 'svelte';

  export let siteKey: string;

  interface Entry {
    id: number;
    name: string;
    message: string;
    created_at: string;
  }

  let entries: Entry[] = [];
  let name = '';
  let message = '';
  let token = '';
  let status = '';
  let submitting = false;

  function loadTurnstile() {
    if (!siteKey || document.querySelector('script[data-turnstile]')) return;
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
    script.async = true;
    script.defer = true;
    script.dataset.turnstile = 'true';
    document.head.appendChild(script);
  }

  async function loadEntries() {
    try {
      const res = await fetch('/api/guestbook');
      if (res.ok) entries = await res.json();
    } catch {
      entries = [];
    }
  }

  onMount(() => {
    loadTurnstile();
    loadEntries();
    (window as any).onTurnstileSuccess = (value: string) => {
      token = value;
    };
  });

  async function submit() {
    submitting = true;
    status = '';
    try {
      const res = await fetch('/api/guestbook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, message, token }),
      });
      if (res.status === 201) {
        status = 'Thanks! Your entry is awaiting moderation.';
        name = '';
        message = '';
      } else {
        const data = await res.json().catch(() => ({}));
        status = data.errors?.join(' ') || 'Could not submit your entry. Please try again.';
      }
    } catch {
      status = 'Could not submit your entry. Please try again.';
    } finally {
      submitting = false;
    }
  }
</script>

<section class="guestbook">
  <form class="guestbook-form" on:submit|preventDefault={submit}>
    <div class="form-field">
      <label for="guestbook-name">Name</label>
      <input id="guestbook-name" class="form-field" type="text" bind:value={name} maxlength="80" required />
    </div>
    <div class="form-field">
      <label for="guestbook-message">Message</label>
      <textarea id="guestbook-message" class="form-field" rows="4" bind:value={message} maxlength="1000" required></textarea>
    </div>
    {#if siteKey}
      <div class="cf-turnstile" data-sitekey={siteKey} data-callback="onTurnstileSuccess"></div>
    {/if}
    <input type="hidden" bind:value={token} />
    <button type="submit" class="submit-button" disabled={submitting}>
      {submitting ? 'Submitting...' : 'Sign guestbook'}
    </button>
    {#if status}<p class="form-status">{status}</p>{/if}
  </form>

  <ul class="guestbook-entries">
    {#each entries as entry (entry.id)}
      <li>
        <strong>{entry.name}</strong>
        <p>{entry.message}</p>
      </li>
    {/each}
  </ul>
</section>
