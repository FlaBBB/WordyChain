<script lang="ts">
  import { goto } from "$app/navigation";
  import { onMount } from "svelte";
  import { get } from "svelte/store";
  import { roomStore } from "$lib/state/roomStore";

  let nickname = "";
  let roomCode = "";
  const room = roomStore.room;
  const commandError = roomStore.commandError;

  onMount(() => {
    roomStore.ensureConnection();

    const existingRoom = get(roomStore.room);
    if (existingRoom) {
      void goto(`/room/${existingRoom.code}`);
    }
  });

  $: activeRoom = $room;
  $: errorMessage = $commandError;
  $: canCreate = nickname.trim().length > 0;
  $: canJoin = nickname.trim().length > 0 && roomCode.trim().length === 6;

  function handleCreate(): void {
    roomStore.clearError();
    roomStore.createRoom(nickname);
  }

  function handleJoin(): void {
    roomStore.clearError();
    roomStore.joinRoom(roomCode, nickname);
  }

  function preventDefaultAndRun(event: SubmitEvent, callback: () => void): void {
    event.preventDefault();
    callback();
  }

  $: if (activeRoom) {
    void goto(`/room/${activeRoom.code}`);
  }
</script>

<svelte:head>
  <title>WordyChainID</title>
</svelte:head>

<div class="page">
  <section class="panel intro">
    <div>
      <h1>WordyChainID</h1>
      <p>Masuk ke room aktif atau buat room baru untuk mulai bermain.</p>
    </div>

    {#if errorMessage}
      <p class="error">{errorMessage}</p>
    {/if}

    <label class="field">
      <span>Nickname</span>
      <input bind:value={nickname} maxlength="24" placeholder="Masukkan nickname" />
    </label>
  </section>

  <section class="panel grid">
    <form class="card" onsubmit={(event) => preventDefaultAndRun(event, handleCreate)}>
      <h2>Buat Room</h2>
      <p>Host akan mengatur mode, jumlah pemain, nyawa, dan timer dari lobby.</p>
      <button type="submit" disabled={!canCreate}>Buat room</button>
    </form>

    <form class="card" onsubmit={(event) => preventDefaultAndRun(event, handleJoin)}>
      <h2>Gabung Room</h2>
      <label class="field">
        <span>Kode room</span>
        <input bind:value={roomCode} maxlength="6" placeholder="Contoh: ABC123" oninput={() => (roomCode = roomCode.toUpperCase())} />
      </label>
      <button type="submit" disabled={!canJoin}>Gabung</button>
    </form>
  </section>
</div>

<style>
  .page {
    max-width: 1120px;
    margin: 0 auto;
    padding: 40px 32px 56px;
    display: grid;
    gap: 24px;
  }

  .panel {
    background: #ffffff;
    border: 1px solid #d1d5db;
    border-radius: 8px;
    padding: 24px;
    box-shadow: 0 1px 2px rgba(17, 24, 39, 0.06);
  }

  .intro {
    display: grid;
    gap: 16px;
  }

  .intro h1,
  .card h2 {
    margin: 0 0 8px;
  }

  .intro p,
  .card p {
    margin: 0;
    color: #4b5563;
    line-height: 1.5;
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 24px;
  }

  .card {
    display: grid;
    gap: 16px;
  }

  .field {
    display: grid;
    gap: 8px;
    color: #374151;
  }

  input {
    height: 44px;
    padding: 0 12px;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    background: #ffffff;
  }

  button {
    height: 44px;
    border: 0;
    border-radius: 8px;
    background: #111827;
    color: #ffffff;
    cursor: pointer;
  }

  button:disabled {
    background: #94a3b8;
    cursor: not-allowed;
  }

  .error {
    padding: 12px 14px;
    border-radius: 8px;
    background: #fee2e2;
    color: #991b1b;
  }
</style>
