<script lang="ts">
  import { onMount } from 'svelte';

  interface Window {
    region: string;
    sowIndoors?: string;
    sowOutdoors?: string;
    transplant?: string;
    harvest?: string;
  }

  export let windows: Window[] = [];

  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];

  let region = '';
  let month = '';

  $: regions = [...new Set(windows.map((w) => w.region))];

  $: filtered = windows.filter(
    (w) =>
      (!region || w.region === region) &&
      (!month ||
        [w.sowIndoors, w.sowOutdoors, w.transplant, w.harvest].some((v) =>
          v?.toLowerCase().includes(month.toLowerCase()),
        )),
  );

  onMount(() => {
    document.querySelectorAll('[data-regional-static]').forEach((el) => {
      (el as HTMLElement).style.display = 'none';
    });
  });
</script>

<div class="regional-filter">
  <select bind:value={region} aria-label="Filter by region">
    <option value="">All regions</option>
    {#each regions as r}
      <option value={r}>{r}</option>
    {/each}
  </select>
  <select bind:value={month} aria-label="Filter by month">
    <option value="">All months</option>
    {#each months as m}
      <option value={m}>{m}</option>
    {/each}
  </select>
</div>

<div class="regional-table-wrap">
  <table>
    <thead>
      <tr>
        <th scope="col">Region</th>
        <th scope="col">Sow Indoors</th>
        <th scope="col">Sow Outdoors</th>
        <th scope="col">Transplant</th>
        <th scope="col">Harvest</th>
      </tr>
    </thead>
    <tbody>
      {#each filtered as w}
        <tr>
          <td>{w.region}</td>
          <td>{w.sowIndoors ?? ''}</td>
          <td>{w.sowOutdoors ?? ''}</td>
          <td>{w.transplant ?? ''}</td>
          <td>{w.harvest ?? ''}</td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>
