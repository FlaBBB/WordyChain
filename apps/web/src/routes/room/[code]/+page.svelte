<script lang="ts">
  import { page } from "$app/stores";
  import { goto } from "$app/navigation";
  import { onDestroy, onMount } from "svelte";
  import { ROUND_LIVES, type GameMode, type RoomSettings } from "@wordychainid/shared";
  import { roomStore } from "$lib/state/roomStore";

  let inputWord = "";
  let now = Date.now();
  let timer: number | null = null;
  const room = roomStore.room;
  const selfPlayerStore = roomStore.selfPlayer;
  const commandError = roomStore.commandError;

  onMount(() => {
    roomStore.ensureConnection();

    timer = window.setInterval(() => {
      now = Date.now();
    }, 250);

    return () => {
      if (timer !== null) window.clearInterval(timer);
    };
  });

  onDestroy(() => {
    if (timer !== null) window.clearInterval(timer);
  });

  $: currentRoom = $room;
  $: selfPlayer = $selfPlayerStore;
  $: errorMessage = $commandError;
  $: roomCode = currentRoom?.code ?? $page.params.code?.toUpperCase() ?? "";
  $: turnPlayer = currentRoom?.currentTurn
    ? currentRoom.players.find((player) => player.id === currentRoom.currentTurn?.playerId) ?? null
    : null;
  $: winner = currentRoom?.winnerId
    ? currentRoom.players.find((player) => player.id === currentRoom.winnerId) ?? null
    : null;
  $: secondsRemaining = currentRoom?.currentTurn ? Math.max(0, Math.ceil((currentRoom.currentTurn.endsAt - now) / 1000)) : 0;
  $: attemptsUsed = currentRoom?.currentTurn ? ROUND_LIVES - currentRoom.currentTurn.roundLivesRemaining : 0;
  $: isHost = Boolean(selfPlayer?.isHost);
  $: isMyTurn = Boolean(selfPlayer && turnPlayer && selfPlayer.id === turnPlayer.id);
  $: settings = currentRoom?.settings;
  $: hasActiveRoom = Boolean(currentRoom && currentRoom.code === roomCode);

  function handleLeave(): void {
    roomStore.leaveRoom();
    void goto("/");
  }

  function handleStart(): void {
    roomStore.clearError();
    roomStore.startRoom();
  }

  function handleSubmitWord(): void {
    if (!inputWord.trim()) return;
    roomStore.clearError();
    roomStore.submitWord(inputWord);
    inputWord = "";
  }

  function preventDefaultAndRun(event: SubmitEvent, callback: () => void): void {
    event.preventDefault();
    callback();
  }

  function updateSetting<Key extends keyof RoomSettings>(key: Key, value: RoomSettings[Key]): void {
    if (!settings) return;
    roomStore.clearError();
    roomStore.updateSettings({ ...settings, [key]: value });
  }

  function handleKick(playerId: string): void {
    roomStore.clearError();
    roomStore.kickPlayer(playerId);
  }

  function handleReturnToHome(): void {
    roomStore.leaveRoom();
    void goto("/");
  }

  $: if (currentRoom && currentRoom.code !== roomCode) {
    void goto(`/room/${currentRoom.code}`);
  }
</script>

<svelte:head>
  <title>Room {roomCode} | WordyChainID</title>
</svelte:head>

<div class="page">
  <header class="topbar">
    <div>
      <h1>Room {roomCode || "-"}</h1>
      <p>Realtime desktop client untuk WordyChainID.</p>
    </div>
    <button type="button" class="secondary" onclick={handleLeave}>Keluar</button>
  </header>

  {#if errorMessage}
    <p class="error">{errorMessage}</p>
  {/if}

  {#if !hasActiveRoom}
    <section class="panel empty">
      <h2>Belum ada sesi room aktif</h2>
      <p>Buat atau gabung room dari halaman utama untuk mulai bermain.</p>
      <button type="button" onclick={() => goto("/")}>Kembali ke beranda</button>
    </section>
  {:else if currentRoom?.phase === "lobby"}
    <section class="layout">
      <div class="column">
        <section class="panel">
          <h2>Lobby</h2>
          <div class="settings">
            <label>
              <span>Mode</span>
              <select
                disabled={!isHost}
                value={settings?.mode}
                onchange={(event) =>
                  updateSetting("mode", (event.currentTarget as HTMLSelectElement).value as GameMode)}
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </label>

            <label>
              <span>Maks pemain</span>
              <input
                type="number"
                min="2"
                max="8"
                value={settings?.maxPlayers ?? 2}
                disabled={!isHost}
                onchange={(event) =>
                  updateSetting("maxPlayers", Number((event.currentTarget as HTMLInputElement).value))}
              />
            </label>

            <label>
              <span>Nyawa global</span>
              <input
                type="number"
                min="2"
                max="3"
                value={settings?.globalLives ?? 3}
                disabled={!isHost}
                onchange={(event) =>
                  updateSetting("globalLives", Number((event.currentTarget as HTMLInputElement).value))}
              />
            </label>

            <label>
              <span>Timer giliran</span>
              <input
                type="number"
                min="10"
                max="30"
                value={settings?.turnTimerSeconds ?? 15}
                disabled={!isHost}
                onchange={(event) =>
                  updateSetting("turnTimerSeconds", Number((event.currentTarget as HTMLInputElement).value))}
              />
            </label>
          </div>

          <div class="actions">
            <button type="button" onclick={handleStart} disabled={!isHost || (currentRoom?.players.length ?? 0) < 2}>
              Mulai permainan
            </button>
          </div>
        </section>
      </div>

      <div class="column">
        <section class="panel">
          <h2>Pemain</h2>
          <ul class="players">
            {#each currentRoom.players as player}
              <li>
                <div>
                  <strong>{player.nickname}</strong>
                  <span>{player.isHost ? "Host" : "Pemain"}</span>
                </div>

                {#if isHost && !player.isHost}
                  <button type="button" class="secondary" onclick={() => handleKick(player.id)}>Keluarkan</button>
                {/if}
              </li>
            {/each}
          </ul>
        </section>
      </div>
    </section>
  {:else if currentRoom?.phase === "playing"}
    <section class="layout">
      <div class="column wide">
        <section class="panel">
          <h2>Permainan Berjalan</h2>
          <div class="status-grid">
            <div>
              <span class="label">Awalan wajib</span>
              <strong>{currentRoom.currentTurn?.requiredSuffix ?? "-"}</strong>
            </div>
            <div>
              <span class="label">Giliran</span>
              <strong>{turnPlayer?.nickname ?? "-"}</strong>
            </div>
            <div>
              <span class="label">Kata sebelumnya</span>
              <strong>{currentRoom.currentTurn?.previousWord ?? "-"}</strong>
            </div>
            <div>
              <span class="label">Timer</span>
              <strong>{secondsRemaining} dtk</strong>
            </div>
            <div>
              <span class="label">Percobaan ronde</span>
              <strong>{attemptsUsed}/{ROUND_LIVES}</strong>
            </div>
            <div>
              <span class="label">Turn ID</span>
              <strong>{currentRoom.currentTurn?.turnId ?? "-"}</strong>
            </div>
          </div>

          <form class="submit-form" onsubmit={(event) => preventDefaultAndRun(event, handleSubmitWord)}>
            <input
              bind:value={inputWord}
              maxlength="64"
              placeholder={isMyTurn ? "Masukkan kata" : "Menunggu giliran Anda"}
              disabled={!isMyTurn}
            />
            <button type="submit" disabled={!isMyTurn || !inputWord.trim()}>Kirim</button>
          </form>
        </section>

        <section class="panel">
          <h2>Pesan Sistem</h2>
          <ul class="messages">
            {#each currentRoom.messages as message}
              <li>
                <span class="badge {message.kind}">{message.kind}</span>
                <span>{message.text}</span>
              </li>
            {/each}
          </ul>
        </section>
      </div>

      <div class="column">
        <section class="panel">
          <h2>Pemain</h2>
          <ul class="players compact">
            {#each currentRoom.players as player}
              <li>
                <div>
                  <strong>{player.nickname}</strong>
                  <span>{player.status}</span>
                </div>
                <span>{player.globalLives} nyawa</span>
              </li>
            {/each}
          </ul>
        </section>

        <section class="panel">
          <h2>Kata Terpakai</h2>
          <div class="used-words">
            {#each currentRoom.usedWords as word}
              <span>{word}</span>
            {/each}
          </div>
        </section>
      </div>
    </section>
  {:else if currentRoom?.phase === "finished"}
    <section class="panel empty">
      <h2>Permainan Selesai</h2>
      <p>Pemenang: <strong>{winner?.nickname ?? "Belum tersedia"}</strong></p>
      <button type="button" onclick={handleReturnToHome}>Kembali</button>
    </section>
  {/if}
</div>

<style>
  .page {
    max-width: 1280px;
    margin: 0 auto;
    padding: 28px 32px 48px;
    display: grid;
    gap: 20px;
  }

  .topbar,
  .layout {
    display: grid;
    gap: 20px;
  }

  .topbar {
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: start;
  }

  .topbar h1,
  .panel h2 {
    margin: 0 0 8px;
  }

  .topbar p,
  .panel p {
    margin: 0;
    color: #4b5563;
  }

  .layout {
    grid-template-columns: minmax(0, 2fr) minmax(320px, 1fr);
    align-items: start;
  }

  .column,
  .wide {
    display: grid;
    gap: 20px;
  }

  .panel {
    background: #ffffff;
    border: 1px solid #d1d5db;
    border-radius: 8px;
    padding: 20px;
    box-shadow: 0 1px 2px rgba(17, 24, 39, 0.06);
  }

  .empty {
    min-height: 260px;
    align-content: center;
    justify-items: start;
    gap: 16px;
  }

  .settings,
  .status-grid {
    display: grid;
    gap: 14px;
  }

  .settings {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .status-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    margin-bottom: 20px;
  }

  .settings label,
  .status-grid div {
    display: grid;
    gap: 8px;
  }

  .label {
    color: #6b7280;
    font-size: 14px;
  }

  input,
  select,
  button {
    height: 42px;
    border-radius: 8px;
    font: inherit;
  }

  input,
  select {
    padding: 0 12px;
    border: 1px solid #cbd5e1;
    background: #ffffff;
  }

  button {
    padding: 0 16px;
    border: 0;
    background: #111827;
    color: #ffffff;
    cursor: pointer;
  }

  button:disabled {
    background: #94a3b8;
    cursor: not-allowed;
  }

  .secondary {
    background: #e5e7eb;
    color: #111827;
  }

  .actions,
  .submit-form {
    display: flex;
    gap: 12px;
    align-items: center;
  }

  .submit-form input {
    flex: 1;
  }

  .players,
  .messages {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    gap: 12px;
  }

  .players li,
  .messages li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 14px;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
  }

  .players li div,
  .messages li {
    color: #374151;
  }

  .players li div,
  .messages li,
  .messages li span:last-child {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .compact li {
    align-items: flex-start;
  }

  .used-words {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }

  .used-words span,
  .badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 999px;
    padding: 6px 10px;
    background: #f3f4f6;
    color: #111827;
    font-size: 14px;
  }

  .badge.info {
    background: #dbeafe;
  }

  .badge.success {
    background: #dcfce7;
  }

  .badge.warning {
    background: #fef3c7;
  }

  .badge.error,
  .error {
    background: #fee2e2;
    color: #991b1b;
  }

  .error {
    margin: 0;
    padding: 12px 14px;
    border-radius: 8px;
  }
</style>
