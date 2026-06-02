<script lang="ts">
  import { goto } from "$app/navigation";
  import { onMount } from "svelte";
  import { get } from "svelte/store";
  import { roomStore } from "$lib/state/roomStore";

  let nickname = "";
  let roomCode = "";
  let isJoinOpen = false;
  const room = roomStore.room;
  const commandError = roomStore.commandError;

  const eyebrowClass = "m-0 text-xs font-black tracking-[0.14em] text-red-600 uppercase";
  const primaryButtonClass =
    "h-[50px] cursor-pointer rounded-[10px] border-0 bg-gradient-to-br from-slate-900 to-slate-700 font-black text-white shadow-[0_12px_24px_rgba(15,23,42,0.18)] disabled:cursor-not-allowed disabled:bg-slate-400 disabled:bg-none disabled:shadow-none";
  const secondaryButtonClass =
    "h-[50px] cursor-pointer rounded-[10px] border border-slate-300 bg-white/85 font-black text-[#101827] shadow-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400";
  const inputClass =
    "h-[50px] rounded-[10px] border border-slate-300 bg-white px-3.5 text-[17px] font-bold text-[#101827]";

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

  function openJoinPanel(): void {
    roomStore.clearError();
    isJoinOpen = true;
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

<main class="mx-auto grid w-[min(1160px,calc(100vw_-_56px))] gap-[18px] py-7 pb-11">
  <section
    class="grid min-h-[306px] grid-cols-[minmax(0,1fr)_430px] items-stretch gap-[22px] rounded-[18px] border border-slate-500/40 bg-[linear-gradient(135deg,rgba(255,255,255,0.92),rgba(241,245,249,0.88)),linear-gradient(90deg,rgba(220,38,38,0.08),transparent_48%)] p-6 shadow-[var(--shadow-panel)]"
    data-testid="home-hero"
  >
    <div class="grid content-center gap-3">
      <p class={eyebrowClass}>Private room survival</p>
      <h1 class="m-0 text-[72px] leading-[0.95] font-black text-[#101827]">WordyChainID</h1>
      <p class="m-0 max-w-[620px] text-xl leading-[1.45] font-semibold text-slate-800">
        Sambung kata cepat berbasis room. Giliran aktif jadi sorotan, awalan wajib jadi tekanan.
      </p>
    </div>

    <div
      class="grid gap-3 rounded-[20px] border border-slate-700 bg-[linear-gradient(180deg,#111827,#0f172a_54%,#1f2937)] p-4 text-slate-50"
      aria-hidden="true"
    >
      <div class="grid grid-cols-[minmax(0,1fr)_82px] items-center gap-3">
        <span class="text-lg font-extrabold text-slate-300">Giliran Raka</span>
        <strong
          class="grid size-[82px] place-items-center rounded-full border-4 border-red-500 text-[34px] shadow-[0_0_0_8px_rgba(239,68,68,0.12)]"
          >07</strong
        >
      </div>
      <div class="grid min-h-[136px] place-items-center gap-1.5 rounded-[18px] border border-slate-700 bg-slate-950/65">
        <span class="text-[13px] tracking-[0.1em] text-slate-400 uppercase">Awalan wajib</span>
        <strong class="text-[66px] leading-none tracking-[0.14em]">ANG</strong>
        <small class="text-[13px] tracking-[0.1em] text-slate-400 uppercase">dari kata: uang</small>
      </div>
      <div class="grid grid-cols-3 gap-2">
        <span class="grid min-h-10 items-center rounded-xl border border-slate-700 bg-slate-950 px-3 text-[13px] font-bold text-slate-300">
          Raka · aktif
        </span>
        <span class="grid min-h-10 items-center rounded-xl border border-slate-700 bg-slate-950 px-3 text-[13px] font-bold text-slate-300">
          Dina · aman
        </span>
        <span class="grid min-h-10 items-center rounded-xl border border-slate-700 bg-slate-950 px-3 text-[13px] font-bold text-slate-300">
          Bayu · rawan
        </span>
      </div>
    </div>
  </section>

  {#if errorMessage}
    <p class="m-0 rounded-[10px] border border-red-300 bg-red-100 px-4 py-3.5 font-extrabold text-red-800" role="alert">
      {errorMessage}
    </p>
  {/if}

  <section
    class="grid min-h-[300px] content-between gap-[22px] rounded-[18px] border border-slate-300 bg-white/90 p-7 shadow-[0_12px_34px_rgba(15,23,42,0.08)]"
    data-testid="room-entry"
  >
    <div class="grid gap-[18px]">
      <div class="grid gap-1.5">
        <p class={eyebrowClass}>Mulai bermain</p>
        <h2 class="m-0 text-[28px] leading-[1.1] font-black">Nama dulu, lalu pilih aksi</h2>
        <p class="m-0 leading-normal text-slate-500">Nickname wajib untuk buat room dan gabung room.</p>
      </div>

      <label class="grid gap-2 text-[13px] font-extrabold tracking-[0.08em] text-slate-800 uppercase">
        <span>Nickname</span>
        <input class={inputClass} bind:value={nickname} maxlength="24" placeholder="Nama pemain" autocomplete="nickname" />
      </label>
    </div>

    <div class="grid grid-cols-2 gap-3">
      <button class={primaryButtonClass} type="button" disabled={!canCreate} onclick={handleCreate}>Buat Room</button>
      <button
        class={isJoinOpen ? primaryButtonClass : secondaryButtonClass}
        type="button"
        disabled={!canCreate}
        onclick={openJoinPanel}
      >
        Gabung Room
      </button>
    </div>

    {#if isJoinOpen}
      <form
        class="grid grid-cols-[minmax(0,1fr)_160px] items-end gap-3 rounded-[14px] border border-slate-200 bg-slate-50 p-4"
        onsubmit={(event) => preventDefaultAndRun(event, handleJoin)}
      >
        <label class="grid gap-2 text-[13px] font-extrabold tracking-[0.08em] text-slate-800 uppercase">
          <span>Kode room</span>
          <input
            class="{inputClass} h-16 text-[31px] font-black tracking-[0.14em] uppercase"
            bind:value={roomCode}
            maxlength="6"
            placeholder="ABC123"
            oninput={() => (roomCode = roomCode.toUpperCase())}
          />
        </label>

        <button class={primaryButtonClass} type="submit" disabled={!canJoin}>Gabung</button>
      </form>
    {/if}
  </section>
</main>
