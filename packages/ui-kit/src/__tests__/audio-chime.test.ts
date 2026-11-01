// packages/ui-kit/src/__tests__/audio-chime.test.ts
import { describe, it, expect, vi } from 'vitest';
import { playDualToneDeskChime, AudioContextLike } from '../audio-chime';

describe('playDualToneDeskChime', () => {
  it('synthesizes 880Hz -> 1320Hz dual-tone oscillator and schedules ramp', () => {
    const mockOscillator = {
      type: 'sine',
      frequency: {
        setValueAtTime: vi.fn(),
      },
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
    };

    const mockGain = {
      gain: {
        setValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
      },
      connect: vi.fn(),
    };

    const mockAudioContext: AudioContextLike = {
      currentTime: 10.0,
      destination: { id: 'speaker_out' },
      createOscillator: vi.fn().mockReturnValue(mockOscillator),
      createGain: vi.fn().mockReturnValue(mockGain),
    };

    playDualToneDeskChime(mockAudioContext);

    // Verify oscillator created and configured
    expect(mockAudioContext.createOscillator).toHaveBeenCalledTimes(1);
    expect(mockOscillator.type).toBe('triangle');

    // Verify Tone 1: 880Hz at t=10.0
    expect(mockOscillator.frequency.setValueAtTime).toHaveBeenCalledWith(880, 10.0);
    // Verify Tone 2: 1320Hz at t=10.16
    expect(mockOscillator.frequency.setValueAtTime).toHaveBeenCalledWith(1320, 10.16);

    // Verify gain envelope: 0.35 at t=10.0, decaying to 0.001 at t=10.44
    expect(mockGain.gain.setValueAtTime).toHaveBeenCalledWith(0.35, 10.0);
    expect(mockGain.gain.exponentialRampToValueAtTime).toHaveBeenCalledWith(0.001, 10.44);

    // Verify routing and start/stop schedule
    expect(mockOscillator.connect).toHaveBeenCalledWith(mockGain);
    expect(mockGain.connect).toHaveBeenCalledWith(mockAudioContext.destination);
    expect(mockOscillator.start).toHaveBeenCalledWith(10.0);
    expect(mockOscillator.stop).toHaveBeenCalledWith(10.45);
  });
});
