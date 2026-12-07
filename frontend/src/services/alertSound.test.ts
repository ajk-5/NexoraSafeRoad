import { afterEach, expect, it, vi } from "vitest";

import type { Severity } from "../types/api";
import { enableSound, playAlertSound, stopSound } from "./alertSound";

function audioParam() {
  return {
    setValueAtTime: vi.fn<(value: number, time: number) => void>(),
    linearRampToValueAtTime: vi.fn<(value: number, time: number) => void>(),
  };
}

class TestOscillator {
  type: OscillatorType = "sine";
  frequency = audioParam();
  connect = vi.fn();
  disconnect = vi.fn();
  start = vi.fn<(time: number) => void>();
  stop = vi.fn();
}

afterEach(() => {
  stopSound();
  vi.unstubAllGlobals();
});

it("schedules distinct severity sounds and scales their output with the volume setting", async () => {
  const oscillators: TestOscillator[] = [];
  const gains: ReturnType<typeof audioParam>[] = [];
  vi.stubGlobal("AudioContext", class {
    state = "running";
    currentTime = 4;
    destination = {};

    createOscillator() {
      const oscillator = new TestOscillator();
      oscillators.push(oscillator);
      return oscillator;
    }

    createGain() {
      const gain = audioParam();
      gains.push(gain);
      return { gain, connect: vi.fn(), disconnect: vi.fn() };
    }
  });
  expect(await enableSound()).toBe(true);

  const play = (severity: Severity, volume = 1) => {
    const firstOscillator = oscillators.length;
    expect(playAlertSound(volume, severity)).toBe(true);
    return oscillators.slice(firstOscillator);
  };
  const pitch = (oscillator: TestOscillator) => oscillator.frequency.setValueAtTime.mock.calls[0]![0];

  const low = play("LOW");
  expect(low.map((oscillator) => oscillator.type)).toEqual(["sine", "sine"]);
  expect(pitch(low[1]!)).toBeGreaterThan(pitch(low[0]!));

  const medium = play("MEDIUM");
  expect(medium.map((oscillator) => oscillator.type)).toEqual(["triangle", "triangle", "triangle"]);
  expect(pitch(medium[1]!)).toBeGreaterThan(pitch(medium[0]!));
  expect(pitch(medium[2]!)).toBeGreaterThan(pitch(medium[1]!));

  const high = play("HIGH");
  expect(high).toHaveLength(6);
  expect(high.every((oscillator) => oscillator.type === "sawtooth")).toBe(true);
  expect(high.map((oscillator) => {
    const [target] = oscillator.frequency.linearRampToValueAtTime.mock.calls[0]!;
    return Math.sign(target - pitch(oscillator));
  })).toEqual([1, -1, 1, -1, 1, -1]);
  const starts = high.map((oscillator) => oscillator.start.mock.calls[0]![0]);
  expect(starts[3]! - starts[2]!).toBeGreaterThan(starts[1]! - starts[0]!);
  expect(starts[3]! - starts[2]!).toBeGreaterThan(starts[4]! - starts[3]!);

  const peak = () => Math.max(...gains.at(-1)!.linearRampToValueAtTime.mock.calls.map(([value]) => value));
  const fullVolume = peak();
  expect(fullVolume).toBeGreaterThan(0);
  play("HIGH", 0.5);
  expect(peak()).toBeCloseTo(fullVolume / 2);
  expect(play("HIGH", 0)).toHaveLength(0);
});
