import type { Severity } from "../types/api";

export const ALERT_SOUND_PATTERNS = {
  LOW: { spacing: 0.65 },
  MEDIUM: { spacing: 0.4 },
  HIGH: { spacing: 0.24 },
} as const satisfies Record<Severity, { spacing: number }>;

const TONE_FREQUENCY = 740;
const PULSE_COUNT = 6;

let context: AudioContext | undefined;
const playing = new Set<OscillatorNode>();

export function soundReady(): boolean {
  return context?.state === "running";
}

/** Call from a user gesture so browser autoplay policies can authorize sound. */
export async function enableSound(): Promise<boolean> {
  try {
    if (!context || context.state === "closed") context = new AudioContext();
    if (context.state !== "running") await context.resume();
    return soundReady();
  } catch { return false; }
}

export function stopSound(): void {
  for (const oscillator of playing) {
    try { oscillator.stop(); } catch { /* Already ended. */ }
  }
  playing.clear();
}

/** Every severity uses the same six sharp tones; only their tempo changes. */
export function playAlertSound(volume: number, severity: Severity = "HIGH"): boolean {
  if (!context || !soundReady()) return false;
  stopSound();
  const level = Math.max(0, Math.min(1, volume));
  if (level === 0) return true;
  const pattern = ALERT_SOUND_PATTERNS[severity];
  for (let i = 0; i < PULSE_COUNT; i += 1) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const start = context.currentTime + i * pattern.spacing;
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(TONE_FREQUENCY, start);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level * 0.16, start + 0.005);
    gain.gain.setValueAtTime(level * 0.16, start + 0.14);
    gain.gain.linearRampToValueAtTime(0, start + 0.18);
    oscillator.connect(gain);
    gain.connect(context.destination);
    playing.add(oscillator);
    oscillator.onended = () => { playing.delete(oscillator); oscillator.disconnect(); gain.disconnect(); };
    oscillator.start(start);
    oscillator.stop(start + 0.19);
  }
  return true;
}
