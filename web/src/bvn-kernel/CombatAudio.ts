/**
 * Procedural Web Audio combat SFX synthesizer for crisp Alice-in-Cradle / BVN impact feel.
 * Zero external audio assets required; unlocks automatically on first user gesture.
 */
class CombatAudioEngine {
  private ctx: AudioContext | null = null;
  muted = false;

  private ensureCtx(): AudioContext | null {
    if (this.muted || typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playNoise(duration: number, freq: number, q: number, gainPeak: number): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * duration);
    const buf = ctx.createBuffer(1, length, sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 1.6);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(freq, ctx.currentTime);
    filter.Q.setValueAtTime(q, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  }

  private playTone(
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    duration: number,
    gainPeak: number
  ): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playSlash(heavy = false): void {
    this.playNoise(heavy ? 0.14 : 0.08, heavy ? 1100 : 1850, 1.6, heavy ? 0.24 : 0.15);
    this.playTone("triangle", heavy ? 520 : 780, heavy ? 160 : 280, heavy ? 0.11 : 0.06, 0.09);
  }

  playHit(heavy = false): void {
    // Sub-bass impact punch + crisp transient crack
    this.playTone("sine", heavy ? 175 : 145, heavy ? 34 : 52, heavy ? 0.19 : 0.11, heavy ? 0.34 : 0.22);
    this.playNoise(heavy ? 0.12 : 0.065, heavy ? 950 : 1600, 0.9, heavy ? 0.28 : 0.17);
  }

  playGuard(broken = false): void {
    if (broken) {
      this.playTone("sawtooth", 880, 180, 0.22, 0.22);
      this.playNoise(0.2, 2600, 1.2, 0.26);
    } else {
      this.playTone("triangle", 1320, 620, 0.09, 0.16);
      this.playNoise(0.06, 3200, 2.5, 0.12);
    }
  }

  playDash(): void {
    this.playNoise(0.11, 2200, 1.1, 0.15);
  }

  playSubstitution(): void {
    this.playTone("square", 320, 120, 0.07, 0.14);
    this.playNoise(0.14, 900, 0.8, 0.18);
  }

  playUltimate(): void {
    this.playTone("sine", 210, 32, 0.42, 0.38);
    this.playTone("sawtooth", 240, 740, 0.28, 0.12);
    this.playNoise(0.24, 1400, 1.0, 0.2);
  }

  playLoot(): void {
    this.playTone("sine", 880, 1320, 0.09, 0.11);
  }
}

export const combatAudio = new CombatAudioEngine();
