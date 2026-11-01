// packages/ui-kit/src/audio-chime.ts
export interface AudioContextLike {
  currentTime: number;
  destination: unknown;
  createOscillator(): {
    type: string;
    frequency: { setValueAtTime(value: number, startTime: number): void };
    connect(destination: unknown): void;
    start(when?: number): void;
    stop(when?: number): void;
  };
  createGain(): {
    gain: {
      setValueAtTime(value: number, startTime: number): void;
      exponentialRampToValueAtTime(value: number, endTime: number): void;
    };
    connect(destination: unknown): void;
  };
}

/**
 * Synthesizes the fail-safe v6.1 dual-tone desk chime (880Hz -> 1320Hz)
 * with zero external MP3/WAV network dependencies.
 */
export function playDualToneDeskChime(ctx: AudioContextLike): void {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'triangle';
  // Tone 1: 880Hz (A5) for 160ms, Tone 2: 1320Hz (E6) for 280ms
  osc.frequency.setValueAtTime(880, now);
  osc.frequency.setValueAtTime(1320, now + 0.16);

  gain.gain.setValueAtTime(0.35, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.45);
}
