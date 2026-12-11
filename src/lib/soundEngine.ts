import type { SoundId } from '../types/models';

export const BUILT_IN_SOUNDS: Array<{ id: Exclude<SoundId, 'custom'>; label: string; desc: string }> = [
  { id: 'temple-bell', label: 'Temple Bell', desc: 'Warm resonant chime' },
  { id: 'campus-chime', label: 'Campus Chime', desc: 'Bright 3-note alert' },
  { id: 'urgent-pulse', label: 'Urgent Pulse', desc: 'High-priority deadline beep' },
];

let sharedCtx: AudioContext | null = null;
let activeAudioEl: HTMLAudioElement | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedCtx) sharedCtx = new Ctor();
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => undefined);
  }
  return sharedCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'sine',
  peakGain: number = 0.18,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const start = ctx.currentTime + startOffset;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  gain.gain.setValueAtTime(0.001, start);
  gain.gain.exponentialRampToValueAtTime(peakGain, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.03);
}

/** Plays one of the 3 built-in Web Audio sounds or a user-chosen custom audio file. */
export async function playReminderSound(
  soundId: SoundId,
  customSoundDataUrl?: string,
): Promise<void> {
  stopReminderSound();

  if (soundId === 'custom' && customSoundDataUrl) {
    try {
      const audio = new Audio(customSoundDataUrl);
      activeAudioEl = audio;
      await audio.play();
      return;
    } catch {
      // Fall back to built-in Web Audio tone if custom playback is blocked
    }
  }

  const ctx = getAudioContext();
  if (!ctx) return;

  if (soundId === 'temple-bell') {
    playTone(ctx, 528, 0, 1.1, 'sine', 0.22);
    playTone(ctx, 1056, 0, 0.7, 'triangle', 0.08);
    return;
  }

  if (soundId === 'campus-chime') {
    playTone(ctx, 523.25, 0, 0.22, 'triangle', 0.18);
    playTone(ctx, 659.25, 0.18, 0.22, 'triangle', 0.18);
    playTone(ctx, 783.99, 0.36, 0.45, 'triangle', 0.2);
    return;
  }

  // urgent-pulse
  playTone(ctx, 880, 0, 0.16, 'square', 0.12);
  playTone(ctx, 660, 0.2, 0.16, 'square', 0.12);
  playTone(ctx, 880, 0.4, 0.22, 'square', 0.14);
}

export function stopReminderSound(): void {
  if (activeAudioEl) {
    activeAudioEl.pause();
    activeAudioEl.currentTime = 0;
    activeAudioEl = null;
  }
}
