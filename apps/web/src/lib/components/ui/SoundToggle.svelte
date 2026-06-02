<script lang="ts">
  import { muted, setMutedPreference } from "$lib/audio/soundPreferences";

  function toggleMuted(): void {
    setMutedPreference(!$muted);
  }
</script>

<button
  type="button"
  class="inline-flex h-10 items-center gap-2 rounded-full border border-slate-300 bg-white/85 px-3 text-xs font-black tracking-[0.08em] text-slate-800 uppercase shadow-none"
  aria-pressed={$muted}
  aria-label={$muted ? "Nyalakan suara" : "Matikan suara"}
  onclick={toggleMuted}
>
  <span aria-hidden="true">{$muted ? "Sound off" : "Sound on"}</span>
</button>
