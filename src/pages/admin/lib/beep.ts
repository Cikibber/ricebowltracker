const BEEP_HZ = 880;
const BEEP_SECONDS = 0.18;

type AudioCtor = typeof AudioContext;

/** Create the audio context from a user gesture (browsers block it otherwise). */
export function createAudio(): AudioContext | null {
  const Ctor: AudioCtor | undefined =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
  return Ctor ? new Ctor() : null;
}

/** Short sine beep: no audio files to ship. */
export function beep(ctx: AudioContext | null): void {
  if (!ctx) return;
  // Phones suspend audio in the background; without this later beeps are silent.
  if (ctx.state === 'suspended') void ctx.resume();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.value = BEEP_HZ;
  gain.gain.setValueAtTime(0.2, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + BEEP_SECONDS);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + BEEP_SECONDS);
}
