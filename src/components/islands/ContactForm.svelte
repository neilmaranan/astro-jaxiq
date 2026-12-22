<script lang="ts">
  import { onMount } from 'svelte';

  export let siteKey: string;

  let name = '';
  let email = '';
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

  onMount(() => {
    loadTurnstile();
    (window as any).onTurnstileSuccess = (value: string) => {
      token = value;
    };
  });

  async function submit() {
    submitting = true;
    status = '';
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, message, token }),
      });
      if (res.ok) {
        status = 'Thanks, your message has been sent.';
        name = '';
        email = '';
        message = '';
      } else {
        const data = await res.json().catch(() => ({}));
        status = data.errors?.join(' ') || 'Could not send your message. Please try again.';
      }
    } catch {
      status = 'Could not send your message. Please try again.';
    } finally {
      submitting = false;
    }
  }
</script>

<form class="contact-form" on:submit|preventDefault={submit}>
  <div class="form-field">
    <label for="contact-name">Name</label>
    <input id="contact-name" class="form-field" type="text" bind:value={name} maxlength="100" required />
  </div>
  <div class="form-field">
    <label for="contact-email">Email</label>
    <input id="contact-email" class="form-field" type="email" bind:value={email} required />
  </div>
  <div class="form-field">
    <label for="contact-message">Message</label>
    <textarea id="contact-message" class="form-field" rows="6" bind:value={message} maxlength="5000" required></textarea>
  </div>
  {#if siteKey}
    <div class="cf-turnstile" data-sitekey={siteKey} data-callback="onTurnstileSuccess"></div>
  {/if}
  <input type="hidden" bind:value={token} />
  <button type="submit" class="submit-button" disabled={submitting}>
    {submitting ? 'Sending...' : 'Send message'}
  </button>
  {#if status}<p class="form-status">{status}</p>{/if}
</form>
