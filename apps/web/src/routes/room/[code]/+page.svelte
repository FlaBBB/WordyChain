<script lang="ts">
  import { goto } from "$app/navigation";
  import { page } from "$app/stores";
  import { onDestroy, onMount } from "svelte";
  import { ROUND_LIVES, type GameMode, type RoomSettings } from "@wordychainid/shared";
  import { roomStore } from "$lib/state/roomStore";
  import { getPlayerDangerTier, getRoundPressureLabel, getTimerUrgency } from "$lib/ui/presentation";

  let inputWord = "";
  let now = Date.now();
  let timer: number | null = null;
  let draftTimer: number | null = null;
  let lastDraftSent = "";
  const room = roomStore.room;
  const selfPlayerStore = roomStore.selfPlayer;
  const commandError = roomStore.commandError;

  const eyebrowClass = "m-0 text-xs font-black tracking-[0.14em] text-red-600 uppercase";
  const lightPanelClass = "rounded-[18px] border border-slate-300 bg-white/90 shadow-[var(--shadow-panel)]";
  const primaryButtonClass =
    "h-[46px] cursor-pointer rounded-[10px] border-0 bg-gradient-to-br from-slate-900 to-slate-700 px-[17px] font-black text-white shadow-[0_10px_22px_rgba(15,23,42,0.16)] disabled:cursor-not-allowed disabled:bg-slate-400 disabled:bg-none disabled:shadow-none";
  const secondaryButtonClass =
    "h-[46px] cursor-pointer rounded-[10px] border border-slate-300 bg-white/85 px-[17px] font-black text-[#101827] shadow-none";
  const inputClass =
    "h-12 rounded-[10px] border border-slate-300 bg-white px-[13px] font-bold text-[#101827] disabled:bg-slate-200 disabled:text-slate-500";
  const panelHeadingClass = "grid gap-1.5";

  type PlayerPresentationInput = {
    globalLives: number;
    status: string;
  };

  function timerClass(urgency: "calm" | "warning" | "critical"): string {
    const base =
      "grid size-[108px] place-items-center content-center rounded-full border-[5px] shadow-[0_0_0_10px_rgba(100,116,139,0.12)]";
    if (urgency === "critical") {
      return `${base} animate-pulse border-red-500 shadow-[0_0_0_10px_rgba(239,68,68,0.18)]`;
    }
    if (urgency === "warning") {
      return `${base} border-orange-500 shadow-[0_0_0_10px_rgba(249,115,22,0.15)]`;
    }
    return `${base} border-slate-500`;
  }

  function pressureClass(label: string): string {
    const base = "grid gap-1.5 rounded-[15px] border border-slate-700 bg-slate-950/55 p-3";
    if (label === "hampir gugur") return `${base} border-red-500/80 bg-red-950/40`;
    if (label === "tekanan naik") return `${base} border-orange-500/70`;
    return base;
  }

  function playerCardClass(player: PlayerPresentationInput, isActive: boolean): string {
    const base =
      "flex min-h-[52px] items-center justify-between gap-2.5 rounded-[13px] border border-slate-700 bg-slate-900 px-3 py-2.5";
    const active = isActive ? " border-blue-300 shadow-[inset_4px_0_0_#3b82f6]" : "";
    const tier = getPlayerDangerTier(player);
    if (tier === "kritis") return `${base}${active} border-red-700 bg-[#2b0b0e]`;
    if (tier === "rawan") return `${base}${active} border-orange-900`;
    return `${base}${active}`;
  }

  function messageBadgeClass(kind: string): string {
    const base = "inline-grid min-h-[26px] place-items-center rounded-full px-2.5 text-xs font-black uppercase";
    if (kind === "success") return `${base} bg-green-100 text-green-800`;
    if (kind === "warning") return `${base} bg-amber-100 text-amber-800`;
    if (kind === "error") return `${base} bg-red-100 text-red-800`;
    return `${base} bg-slate-200 text-slate-900`;
  }

  onMount(() => {
    roomStore.ensureConnection();

    timer = window.setInterval(() => {
      now = roomStore.getServerNow();
    }, 250);

    return () => {
      if (timer !== null) window.clearInterval(timer);
    };
  });

  onDestroy(() => {
    if (timer !== null) window.clearInterval(timer);
    if (draftTimer !== null) window.clearTimeout(draftTimer);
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
  $: secondsRemaining = currentRoom?.currentTurn
    ? Math.max(0, Math.ceil((currentRoom.currentTurn.endsAt - now) / 1000))
    : 0;
  $: roundPressure = currentRoom?.currentTurn ? getRoundPressureLabel(currentRoom.currentTurn.roundLivesRemaining) : "aman";
  $: timerUrgency = getTimerUrgency(secondsRemaining);
  $: isHost = Boolean(selfPlayer?.isHost);
  $: isMyTurn = Boolean(selfPlayer && turnPlayer && selfPlayer.id === turnPlayer.id);
  $: settings = currentRoom?.settings;
  $: hasActiveRoom = Boolean(currentRoom && currentRoom.code === roomCode);
  $: occupancy = `${currentRoom?.players.length ?? 0}/${settings?.maxPlayers ?? 8} pemain`;
  $: currentDraft =
    currentRoom?.currentDraft && currentRoom?.currentTurn && currentRoom.currentDraft.playerId === currentRoom.currentTurn.playerId
      ? currentRoom.currentDraft.word
      : "";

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
    lastDraftSent = "";
  }

  function sendDraft(word: string): void {
    const normalized = word.trim().toLowerCase();
    if (normalized === lastDraftSent) return;
    lastDraftSent = normalized;
    roomStore.updateDraft(normalized);
  }

  function scheduleDraftUpdate(value: string): void {
    if (!isMyTurn) return;
    if (draftTimer !== null) window.clearTimeout(draftTimer);
    draftTimer = window.setTimeout(() => {
      draftTimer = null;
      sendDraft(value);
    }, 100);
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

<main
  class={currentRoom?.phase === "playing"
    ? "mx-auto grid w-[min(1360px,calc(100vw_-_40px))] gap-3.5 py-[22px] pb-[38px]"
    : "mx-auto grid w-[min(1220px,calc(100vw_-_48px))] gap-3.5 py-[22px] pb-[38px]"}
>
  <header class="flex items-center justify-between gap-3.5">
    <div>
      <p class={eyebrowClass}>{currentRoom?.phase === "playing" ? "Live match" : "Private room"}</p>
      <h1 class="mt-1 mb-0 text-[42px] leading-none font-black tracking-[0.02em]">Room {roomCode || "-"}</h1>
    </div>
    <div class="flex items-center justify-between gap-3.5">
      {#if hasActiveRoom}
        <span class="inline-flex min-h-[38px] items-center rounded-full border border-slate-300 bg-white/80 px-[13px] font-black text-slate-800">
          {occupancy}
        </span>
      {/if}
      <button type="button" class={secondaryButtonClass} onclick={handleLeave}>Keluar</button>
    </div>
  </header>

  {#if errorMessage}
    <p class="rounded-[10px] border border-red-300 bg-red-100 px-[15px] py-[13px] font-extrabold text-red-800" role="alert">
      {errorMessage}
    </p>
  {/if}

  {#if !hasActiveRoom}
    <section class="{lightPanelClass} grid min-h-[300px] content-center justify-items-start gap-3.5 p-[30px]">
      <p class={eyebrowClass}>Tidak ada sesi</p>
      <h2 class="m-0 text-[44px] leading-[1.04] font-black">Belum ada room aktif</h2>
      <p class="m-0 text-slate-500">Buat atau gabung room dari halaman utama untuk mulai bermain.</p>
      <button class={primaryButtonClass} type="button" onclick={() => goto("/")}>Kembali ke beranda</button>
    </section>
  {:else if currentRoom?.phase === "lobby"}
    <section class="grid grid-cols-[minmax(0,1.05fr)_minmax(390px,0.95fr)] items-start gap-4" data-testid="lobby-screen">
      <section class="{lightPanelClass} grid gap-[18px] p-[22px]">
        <div class={panelHeadingClass}>
          <p class={eyebrowClass}>Host controls</p>
          <h2 class="m-0 text-[30px] leading-[1.1] font-black">Siapkan Match</h2>
          <p class="m-0 leading-normal text-slate-500">{isHost ? "Atur format sebelum mulai." : "Menunggu host mengatur match."}</p>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <label class="grid gap-2">
            <span class={eyebrowClass}>Mode</span>
            <select
              class={inputClass}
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

          <label class="grid gap-2">
            <span class={eyebrowClass}>Maks pemain</span>
            <input
              class={inputClass}
              type="number"
              min="2"
              max="8"
              value={settings?.maxPlayers ?? 2}
              disabled={!isHost}
              onchange={(event) => updateSetting("maxPlayers", Number((event.currentTarget as HTMLInputElement).value))}
            />
          </label>

          <label class="grid gap-2">
            <span class={eyebrowClass}>Nyawa global</span>
            <input
              class={inputClass}
              type="number"
              min="2"
              max="3"
              value={settings?.globalLives ?? 3}
              disabled={!isHost}
              onchange={(event) =>
                updateSetting("globalLives", Number((event.currentTarget as HTMLInputElement).value))}
            />
          </label>

          <label class="grid gap-2">
            <span class={eyebrowClass}>Timer giliran</span>
            <input
              class={inputClass}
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

        <button class={primaryButtonClass} type="button" onclick={handleStart} disabled={!isHost || currentRoom.players.length < 2}>
          Mulai permainan
        </button>
      </section>

      <section class="{lightPanelClass} grid gap-[18px] p-[22px]">
        <div class="flex items-center justify-between gap-3.5">
          <div>
            <p class={eyebrowClass}>Roster</p>
            <h2 class="m-0 text-[30px] leading-[1.1] font-black">{occupancy}</h2>
          </div>
          <div
            class="inline-flex min-h-[54px] items-center rounded-[14px] border border-slate-300 bg-white/80 px-[13px] text-[26px] font-black tracking-[0.12em] text-slate-800"
          >
            {currentRoom.code}
          </div>
        </div>

        <ul class="m-0 grid list-none gap-2 p-0">
          {#each currentRoom.players as player}
            <li class="flex min-h-[54px] items-center justify-between gap-3 rounded-[14px] border border-slate-200 bg-slate-50 px-3 py-2.5">
              <div>
                <strong class="block text-[17px]">{player.nickname}</strong>
                <span class="text-[13px] font-bold text-slate-500">{player.isHost ? "Host" : "Pemain"} · {player.status}</span>
              </div>

              {#if isHost && !player.isHost}
                <button type="button" class="{secondaryButtonClass} h-[34px] px-3 text-[13px]" onclick={() => handleKick(player.id)}>
                  Keluarkan
                </button>
              {/if}
            </li>
          {/each}
        </ul>
      </section>
    </section>
  {:else if currentRoom?.phase === "playing"}
    <section class="grid grid-cols-[minmax(0,1fr)_352px] items-start gap-3.5" data-testid="match-screen">
      <section
        class="grid gap-3.5 rounded-[22px] border border-slate-700 bg-[radial-gradient(circle_at_82%_8%,rgba(220,38,38,0.22),transparent_28%),linear-gradient(180deg,#111827,#0f172a_48%,#1f2937)] p-5 text-slate-50 shadow-[0_24px_70px_rgba(15,23,42,0.34)]"
        data-testid="turn-stage"
      >
        <div class="grid grid-cols-[minmax(0,1fr)_108px] items-center gap-3.5">
          <div>
            <p class={eyebrowClass}>Giliran sekarang</p>
            <h2 class="mt-1 mb-0 text-[36px] leading-[1.04] font-black text-slate-50">{turnPlayer?.nickname ?? "-"} harus jawab sekarang</h2>
          </div>
          <div class={timerClass(timerUrgency)} aria-label="{secondsRemaining} detik tersisa">
            <strong class="text-[40px] leading-[0.9]">{secondsRemaining}</strong>
            <span class="text-xs font-black tracking-[0.12em] text-slate-300 uppercase">detik</span>
          </div>
        </div>

        <div class="grid min-h-[214px] place-items-center gap-1.5 rounded-[22px] border border-slate-700 bg-slate-950/70">
          <span class="text-[13px] font-black tracking-[0.1em] text-slate-400 uppercase">Awalan wajib</span>
          <strong class="text-[100px] leading-[0.92] font-black tracking-[0.14em]">
            {currentRoom.currentTurn?.requiredSuffix?.toUpperCase() ?? "-"}
          </strong>
          <small class="text-[13px] font-black tracking-[0.1em] text-slate-400 uppercase">
            dari kata: {currentRoom.currentTurn?.previousWord ?? "-"}
          </small>
        </div>

        <div class="grid grid-cols-3 gap-2.5">
          <div class={pressureClass("aman")}>
            <span class="text-[13px] font-black tracking-[0.1em] text-slate-400 uppercase">Kata sebelumnya</span>
            <strong class="text-xl">{currentRoom.currentTurn?.previousWord ?? "-"}</strong>
          </div>
          <div class={pressureClass(roundPressure)}>
            <span class="text-[13px] font-black tracking-[0.1em] text-slate-400 uppercase">Percobaan ronde</span>
            <strong class="text-xl">{currentRoom.currentTurn?.roundLivesRemaining ?? 0} / {ROUND_LIVES} tersisa</strong>
            <small class="text-[13px] font-black tracking-[0.1em] text-slate-400 uppercase">{roundPressure}</small>
          </div>
          <div class={pressureClass("aman")}>
            <span class="text-[13px] font-black tracking-[0.1em] text-slate-400 uppercase">Turn</span>
            <strong class="text-xl">#{currentRoom.currentTurn?.turnId ?? "-"}</strong>
          </div>
        </div>

        <div class="grid min-h-[58px] gap-1.5 rounded-[15px] border border-slate-700 bg-slate-950/55 px-3 py-2.5">
          <span class="text-[13px] font-black tracking-[0.1em] text-slate-400 uppercase">
            Sedang ditulis {turnPlayer?.nickname ?? "-"}
          </span>
          <strong class="min-h-[24px] text-xl text-slate-50">{currentDraft || "-"}</strong>
        </div>

        <form class="grid grid-cols-[minmax(0,1fr)_140px] gap-2.5" onsubmit={(event) => preventDefaultAndRun(event, handleSubmitWord)}>
          <input
            class="h-[54px] rounded-[10px] border border-slate-600 bg-slate-950 px-[13px] text-xl font-bold text-slate-50 disabled:bg-slate-800 disabled:text-slate-500"
            bind:value={inputWord}
            maxlength="64"
            placeholder={isMyTurn ? "Masukkan kata..." : "Menunggu giliran Anda"}
            disabled={!isMyTurn}
            autocomplete="off"
            oninput={(event) => scheduleDraftUpdate((event.currentTarget as HTMLInputElement).value)}
          />
          <button
            class="h-[54px] cursor-pointer rounded-[10px] border-0 bg-gradient-to-br from-red-600 to-red-950 font-black text-white shadow-[0_12px_26px_rgba(220,38,38,0.25)] disabled:cursor-not-allowed disabled:bg-slate-500 disabled:bg-none disabled:shadow-none"
            type="submit"
            disabled={!isMyTurn || !inputWord.trim()}
          >
            Kirim
          </button>
        </form>
      </section>

      <aside class="row-span-2 grid gap-3.5">
        <section class="grid gap-3.5 rounded-[18px] border border-slate-700 bg-slate-900 p-4 text-slate-50 shadow-[0_20px_46px_rgba(15,23,42,0.28)]">
          <div class={panelHeadingClass}>
            <p class={eyebrowClass}>Survival board</p>
            <h2 class="m-0 text-[22px] leading-[1.1] font-black">Pemain</h2>
          </div>
          <ul class="m-0 grid list-none gap-2 p-0">
            {#each currentRoom.players as player}
              <li class={playerCardClass(player, turnPlayer?.id === player.id)}>
                <div>
                  <strong class="block text-base">{player.nickname}</strong>
                  <span class="text-xs font-extrabold text-slate-300 uppercase">
                    {player.status === "eliminated" ? "eliminated" : getPlayerDangerTier(player)}
                  </span>
                </div>
                <span class="text-xs font-extrabold text-slate-50 uppercase">{player.globalLives} nyawa</span>
              </li>
            {/each}
          </ul>
        </section>

        <section class="grid gap-3.5 rounded-[18px] border border-slate-700 bg-slate-900 p-4 text-slate-50 shadow-[0_20px_46px_rgba(15,23,42,0.28)]">
          <div class={panelHeadingClass}>
            <p class={eyebrowClass}>Riwayat kata</p>
            <h2 class="m-0 text-[22px] leading-[1.1] font-black">{currentRoom.usedWords.length} kata</h2>
          </div>
          <div class="flex flex-wrap gap-2">
            {#each currentRoom.usedWords.slice(-18).reverse() as word}
              <span class="inline-flex min-h-[30px] items-center rounded-full border border-slate-700 bg-slate-950 px-2.5 text-[13px] font-extrabold text-slate-300">
                {word}
              </span>
            {/each}
          </div>
        </section>
      </aside>

      <section class="{lightPanelClass} p-4">
        <div class={panelHeadingClass}>
          <p class={eyebrowClass}>Komentator match</p>
          <h2 class="m-0 text-[22px] leading-[1.1] font-black">Pesan Sistem</h2>
        </div>
        <ul class="mt-3.5 grid list-none gap-2 p-0">
          {#each currentRoom.messages.slice(-8).reverse() as message}
            <li class="grid grid-cols-[88px_minmax(0,1fr)] items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
              <span class={messageBadgeClass(message.kind)}>{message.kind}</span>
              <p class="m-0 leading-snug font-bold text-slate-800">{message.text}</p>
            </li>
          {/each}
        </ul>
      </section>
    </section>
  {:else if currentRoom?.phase === "finished"}
    <section class="{lightPanelClass} grid min-h-[300px] content-center justify-items-start gap-3.5 p-[30px]" data-testid="result-screen">
      <p class={eyebrowClass}>Match selesai</p>
      <h2 class="m-0 text-[44px] leading-[1.04] font-black">{winner?.nickname ?? "Pemenang"} bertahan paling akhir</h2>
      <ul class="m-0 grid w-[min(560px,100%)] list-none gap-2 p-0">
        {#each currentRoom.players as player}
          <li class="flex min-h-[54px] items-center justify-between gap-3 rounded-[14px] border border-slate-200 bg-slate-50 px-3 py-2.5">
            <strong class="block text-[17px]">{player.nickname}</strong>
            <span class="text-[13px] font-bold text-slate-500">{player.globalLives} nyawa · {player.status}</span>
          </li>
        {/each}
      </ul>
      <button class={primaryButtonClass} type="button" onclick={handleReturnToHome}>Kembali</button>
    </section>
  {/if}
</main>
