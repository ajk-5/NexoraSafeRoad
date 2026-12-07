import type { Severity } from "../types/api";

interface AlertTone {
  offset: number;
  frequency: number;
  endFrequency?: number;
}

interface AlertSoundPattern {
  waveform: OscillatorType;
  peakGain: number;
  duration: number;
  tones: readonly AlertTone[];
}

const ALERT_SOUND_PATTERNS: Record<Severity, AlertSoundPattern> = {
  LOW: {
    waveform: "sine",
    peakGain: 0.18,
    duration: 0.24,
    tones: [
      { offset: 0, frequency: 540 },
      { offset: 0.32, frequency: 720 },
    ],
  },
  MEDIUM: {
    waveform: "triangle",
    peakGain: 0.24,
    duration: 0.14,
    tones: [
      { offset: 0, frequency: 620 },
      { offset: 0.18, frequency: 820 },
      { offset: 0.36, frequency: 1040 },
    ],
  },
  HIGH: {
    waveform: "sawtooth",
    peakGain: 0.3,
    duration: 0.14,
    tones: [
      { offset: 0, frequency: 760, endFrequency: 1220 },
      { offset: 0.16, frequency: 1220, endFrequency: 760 },
      { offset: 0.32, frequency: 760, endFrequency: 1220 },
      { offset: 0.7, frequency: 1220, endFrequency: 760 },
      { offset: 0.86, frequency: 760, endFrequency: 1220 },
      { offset: 1.02, frequency: 1220, endFrequency: 760 },
    ],
  },
};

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

export function playAlertSound(volume: number, severity: Severity = "HIGH"): boolean {
  if (!context || !soundReady()) return false;
  stopSound();
  const level = Math.max(0, Math.min(1, volume));
  if (level === 0) return true;
  const pattern = ALERT_SOUND_PATTERNS[severity];
  const peak = level * pattern.peakGain;
  const burstStart = context.currentTime + 0.01;
  for (const tone of pattern.tones) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const start = burstStart + tone.offset;
    const end = start + pattern.duration;
    oscillator.type = pattern.waveform;
    oscillator.frequency.setValueAtTime(tone.frequency, start);
    if (tone.endFrequency !== undefined) {
      oscillator.frequency.linearRampToValueAtTime(tone.endFrequency, end);
    }
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(peak, start + 0.008);
    gain.gain.setValueAtTime(peak, start + pattern.duration / 2);
    gain.gain.linearRampToValueAtTime(0, end);
    oscillator.connect(gain);
    gain.connect(context.destination);
    playing.add(oscillator);
    oscillator.onended = () => { playing.delete(oscillator); oscillator.disconnect(); gain.disconnect(); };
    oscillator.start(start);
    oscillator.stop(end);
  }
  return true;
}
