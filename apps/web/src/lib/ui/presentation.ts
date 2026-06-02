type DangerInput = {
  globalLives: number;
  status: string;
};

export function getPlayerDangerTier({
  globalLives,
  status
}: DangerInput): "aman" | "rawan" | "kritis" {
  if (status === "eliminated" || globalLives <= 1) return "kritis";
  if (globalLives === 2) return "rawan";
  return "aman";
}

export function getTimerUrgency(secondsRemaining: number): "calm" | "warning" | "critical" {
  if (secondsRemaining <= 3) return "critical";
  if (secondsRemaining <= 8) return "warning";
  return "calm";
}

export function getRoundPressureLabel(roundLivesRemaining: number): string {
  if (roundLivesRemaining <= 1) return "hampir gugur";
  if (roundLivesRemaining <= 3) return "tekanan naik";
  return "aman";
}
