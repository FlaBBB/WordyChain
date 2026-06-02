<script lang="ts">
  import { browser } from "$app/environment";
  import { onDestroy, onMount } from "svelte";
  import { get } from "svelte/store";
  import "../app.css";
  import { initializeMutedPreference, muted } from "$lib/audio/soundPreferences";
  import { playSoundCue, unlockAudioPlayback } from "$lib/audio/soundPlayer";
  import SoundToggle from "$lib/components/ui/SoundToggle.svelte";
  import { roomStore } from "$lib/state/roomStore";
  import { isBlockedMobileDevice, isSupportedDesktopViewport } from "$lib/viewport";

  let isSupported = true;
  let audioReady = false;
  let lowTimerInterval: number | null = null;
  let timerTickKey: string | null = null;

  const soundCues = roomStore.soundCues;

  function updateViewportSupport(): void {
    if (!browser) return;

    const hasCoarsePointer = window.matchMedia("(pointer: coarse)").matches;
    const hasHover = window.matchMedia("(hover: hover)").matches;
    const isBlockedDevice = isBlockedMobileDevice({
      hasCoarsePointer,
      hasHover,
      maxTouchPoints: navigator.maxTouchPoints,
      userAgent: navigator.userAgent
    });

    isSupported = !isBlockedDevice && isSupportedDesktopViewport(window.innerWidth, window.innerHeight);
  }

  onMount(() => {
    initializeMutedPreference();
    updateViewportSupport();
    window.addEventListener("resize", updateViewportSupport);

    lowTimerInterval = window.setInterval(() => {
      const currentRoom = get(roomStore.room);
      const turn = currentRoom?.currentTurn;
      if (!turn) {
        timerTickKey = null;
        return;
      }

      const secondsRemaining = Math.max(0, Math.ceil((turn.endsAt - roomStore.getServerNow()) / 1000));
      if (secondsRemaining <= 0) {
        timerTickKey = `${turn.turnId}:0`;
        return;
      }

      const nextTickKey = `${turn.turnId}:${secondsRemaining}`;
      if (nextTickKey !== timerTickKey) {
        timerTickKey = nextTickKey;
        if (audioReady && !get(muted)) {
          playSoundCue("timer-tick");
          const lowTimerThreshold = Math.ceil(currentRoom.settings.turnTimerSeconds * 0.3);
          if (secondsRemaining <= lowTimerThreshold) {
            window.setTimeout(() => {
              if (audioReady && !get(muted)) playSoundCue("low-timer");
            }, 150);
          }
        }
      }
    }, 250);

    return () => {
      window.removeEventListener("resize", updateViewportSupport);
      if (lowTimerInterval !== null) window.clearInterval(lowTimerInterval);
    };
  });

  onDestroy(() => {
    if (lowTimerInterval !== null) window.clearInterval(lowTimerInterval);
  });

  async function handleAudioInteraction(): Promise<void> {
    if (audioReady) return;
    audioReady = true;
    await unlockAudioPlayback();
  }

  function handleWindowClick(event: MouseEvent): void {
    if (!audioReady || $muted) return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest("button")) playSoundCue("button-confirm");
  }

  $: if (browser && $soundCues.length > 0) {
    if (audioReady && !$muted) {
      for (const cue of $soundCues) playSoundCue(cue);
    }
    roomStore.clearSoundCues();
  }
</script>

<svelte:window onpointerdown={handleAudioInteraction} onkeydown={handleAudioInteraction} onclick={handleWindowClick} />

{#if isSupported}
  <div class="fixed top-4 right-5 z-50">
    <SoundToggle />
  </div>
  <slot />
{:else}
  <div
    class="grid min-h-screen place-items-center bg-[radial-gradient(circle_at_50%_0%,rgba(220,38,38,0.18),transparent_36%),linear-gradient(180deg,#020617,#111827)] p-8 text-center text-slate-50"
  >
    <div class="grid max-w-[560px] gap-3.5">
      <span class="text-[13px] font-black tracking-[0.16em] text-red-300 uppercase">Desktop only</span>
      <p class="text-[22px] leading-[1.45] font-extrabold">
        Game ini hanya tersedia untuk desktop atau laptop dengan layar minimal 1024x480.
      </p>
    </div>
  </div>
{/if}
