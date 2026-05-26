<script lang="ts">
  import { browser } from "$app/environment";
  import { onMount } from "svelte";
  import { isBlockedMobileDevice, isSupportedDesktopViewport } from "$lib/viewport";

  let isSupported = true;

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
    updateViewportSupport();
    window.addEventListener("resize", updateViewportSupport);

    return () => {
      window.removeEventListener("resize", updateViewportSupport);
    };
  });
</script>

{#if isSupported}
  <slot />
{:else}
  <div class="viewport-blocker">
    <p>Game ini hanya tersedia untuk desktop atau laptop dengan layar minimal 1024x768.</p>
  </div>
{/if}

<style>
  :global(body) {
    margin: 0;
    min-width: 1024px;
    min-height: 100vh;
    font-family:
      Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    background: #f3f4f6;
    color: #111827;
  }

  :global(button),
  :global(input),
  :global(select) {
    font: inherit;
  }

  .viewport-blocker {
    min-height: 100vh;
    display: grid;
    place-items: center;
    padding: 32px;
    background: #111827;
    color: #f9fafb;
    text-align: center;
  }

  .viewport-blocker p {
    max-width: 520px;
    margin: 0;
    font-size: 20px;
    line-height: 1.5;
  }
</style>
