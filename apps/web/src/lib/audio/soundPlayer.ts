import type { SoundCue } from "./soundEvents";

type SoundAsset = {
  file: string;
  volume: number;
};

const soundAssets: Record<SoundCue, SoundAsset> = {
  "button-confirm": { file: "click_002.ogg", volume: 0.38 },
  "room-join": { file: "open_001.ogg", volume: 0.36 },
  "match-start": { file: "confirmation_004.ogg", volume: 0.5 },
  "word-accepted": { file: "confirmation_001.ogg", volume: 0.44 },
  "word-rejected": { file: "error_004.ogg", volume: 0.42 },
  "timer-tick": { file: "tick_001.ogg", volume: 0.24 },
  "low-timer": { file: "tick_004.ogg", volume: 0.32 },
  "life-lost": { file: "drop_003.ogg", volume: 0.48 },
  "player-eliminated": { file: "error_007.ogg", volume: 0.5 },
  winner: { file: "confirmation_002.ogg", volume: 0.56 }
};

const basePath = "/sounds/interface";
const audioCache = new Map<SoundCue, HTMLAudioElement>();

let unlocked = false;

function createAudio(cue: SoundCue): HTMLAudioElement | null {
  if (typeof Audio === "undefined") return null;

  const asset = soundAssets[cue];
  const audio = new Audio(`${basePath}/${asset.file}`);
  audio.preload = "auto";
  audio.volume = asset.volume;
  return audio;
}

function getAudio(cue: SoundCue): HTMLAudioElement | null {
  const cached = audioCache.get(cue);
  if (cached) return cached;

  const audio = createAudio(cue);
  if (!audio) return null;

  audioCache.set(cue, audio);
  return audio;
}

export async function unlockAudioPlayback(): Promise<void> {
  if (typeof window === "undefined" || unlocked) return;

  const buttonAudio = getAudio("button-confirm");
  if (!buttonAudio) return;

  buttonAudio.muted = true;

  try {
    await buttonAudio.play();
    buttonAudio.pause();
    buttonAudio.currentTime = 0;
    unlocked = true;
  } catch {
    // Browsers can still reject audio unlocks. Later direct user clicks may succeed.
  } finally {
    buttonAudio.muted = false;
  }

  for (const cue of Object.keys(soundAssets) as SoundCue[]) {
    getAudio(cue)?.load();
  }
}

export function playSoundCue(cue: SoundCue): void {
  const source = getAudio(cue);
  if (!source) return;

  const audio = source.cloneNode(true) as HTMLAudioElement;
  audio.volume = soundAssets[cue].volume;

  void audio.play().catch(() => {
    // Playback is best-effort because browser autoplay policy can reject it.
  });
}
