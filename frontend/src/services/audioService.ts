/**
 * audioService
 * ------------
 * All game audio is synthesised with the Web Audio API, so the game ships with
 * zero audio files and zero licensing questions. The public surface is a plain
 * sample-bank API: dropping real files into /public/audio and swapping the
 * bodies of `playSfx` / `startMusic` for `AudioBufferSourceNode` playback is a
 * local change.
 *
 * Every entry point is defensive: if the browser blocks or lacks Web Audio the
 * service degrades to a silent no-op and the game keeps running.
 */

export type SfxName =
  | 'click'
  | 'back'
  | 'coin'
  | 'checkpoint'
  | 'crash'
  | 'land'
  | 'jump'
  | 'boost'
  | 'brake'
  | 'levelComplete'
  | 'levelFail'
  | 'purchase'
  | 'denied'
  | 'unlock';

type Ctor = typeof AudioContext;

function getAudioContextCtor(): Ctor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { AudioContext?: Ctor; webkitAudioContext?: Ctor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private available = true;
  private unlocked = false;

  private soundEnabled = true;
  private musicEnabled = true;
  private soundVolume = 0.75;
  private musicVolume = 0.45;

  /* engine loop nodes */
  private engineOsc: OscillatorNode | null = null;
  private engineSub: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private engineRunning = false;

  /* music */
  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicNextTime = 0;

  /* ----------------------------- lifecycle ---------------------------- */

  private ensureContext(): AudioContext | null {
    if (!this.available) return null;
    if (this.ctx) return this.ctx;
    const Ctor = getAudioContextCtor();
    if (!Ctor) {
      this.available = false;
      return null;
    }
    try {
      const ctx = new Ctor();
      const master = ctx.createGain();
      master.gain.value = 0.9;
      master.connect(ctx.destination);

      const sfxBus = ctx.createGain();
      sfxBus.gain.value = this.soundEnabled ? this.soundVolume : 0;
      sfxBus.connect(master);

      const musicBus = ctx.createGain();
      musicBus.gain.value = this.musicEnabled ? this.musicVolume : 0;
      musicBus.connect(master);

      this.ctx = ctx;
      this.master = master;
      this.sfxBus = sfxBus;
      this.musicBus = musicBus;
      return ctx;
    } catch {
      this.available = false;
      return null;
    }
  }

  /** Must be called from a user gesture (browsers block autoplay). */
  unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }
    this.unlocked = true;
  }

  get isUnlocked(): boolean {
    return this.unlocked;
  }

  applySettings(opts: {
    sound: boolean;
    music: boolean;
    soundVolume: number;
    musicVolume: number;
  }): void {
    this.soundEnabled = opts.sound;
    this.musicEnabled = opts.music;
    this.soundVolume = opts.soundVolume;
    this.musicVolume = opts.musicVolume;
    if (this.sfxBus) this.sfxBus.gain.value = opts.sound ? opts.soundVolume : 0;
    if (this.musicBus) this.musicBus.gain.value = opts.music ? opts.musicVolume : 0;
    if (!opts.music) this.stopMusic();
    if (!opts.sound) this.stopEngine();
  }

  private noise(): AudioBuffer | null {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    if (this.noiseBuffer) return this.noiseBuffer;
    const length = Math.floor(ctx.sampleRate * 1.2);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  /* ------------------------------- sfx -------------------------------- */

  private tone(opts: {
    type: OscillatorType;
    from: number;
    to?: number;
    duration: number;
    gain?: number;
    delay?: number;
    bus?: GainNode | null;
  }): void {
    const ctx = this.ensureContext();
    const bus = opts.bus ?? this.sfxBus;
    if (!ctx || !bus) return;
    try {
      const t0 = ctx.currentTime + (opts.delay ?? 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const peak = opts.gain ?? 0.25;
      osc.type = opts.type;
      osc.frequency.setValueAtTime(opts.from, t0);
      if (opts.to !== undefined && opts.to !== opts.from) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(1, opts.to), t0 + opts.duration);
      }
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.duration);
      osc.connect(gain).connect(bus);
      osc.start(t0);
      osc.stop(t0 + opts.duration + 0.05);
    } catch {
      /* ignore */
    }
  }

  private burst(opts: {
    duration: number;
    gain?: number;
    filterFrom?: number;
    filterTo?: number;
    delay?: number;
  }): void {
    const ctx = this.ensureContext();
    const buffer = this.noise();
    if (!ctx || !buffer || !this.sfxBus) return;
    try {
      const t0 = ctx.currentTime + (opts.delay ?? 0);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 1.1;
      filter.frequency.setValueAtTime(opts.filterFrom ?? 900, t0);
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(40, opts.filterTo ?? 180),
        t0 + opts.duration,
      );
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(opts.gain ?? 0.3, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.duration);
      src.connect(filter).connect(gain).connect(this.sfxBus);
      src.start(t0);
      src.stop(t0 + opts.duration + 0.05);
    } catch {
      /* ignore */
    }
  }

  playSfx(name: SfxName): void {
    if (!this.soundEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);

    switch (name) {
      case 'click':
        this.tone({ type: 'square', from: 660, to: 880, duration: 0.07, gain: 0.14 });
        break;
      case 'back':
        this.tone({ type: 'square', from: 520, to: 320, duration: 0.09, gain: 0.13 });
        break;
      case 'coin':
        this.tone({ type: 'triangle', from: 1180, duration: 0.07, gain: 0.16 });
        this.tone({ type: 'triangle', from: 1760, duration: 0.12, gain: 0.14, delay: 0.06 });
        break;
      case 'checkpoint':
        this.tone({ type: 'triangle', from: 660, duration: 0.1, gain: 0.18 });
        this.tone({ type: 'triangle', from: 880, duration: 0.1, gain: 0.18, delay: 0.09 });
        this.tone({ type: 'triangle', from: 1320, duration: 0.22, gain: 0.16, delay: 0.18 });
        break;
      case 'crash':
        this.burst({ duration: 0.55, gain: 0.42, filterFrom: 1600, filterTo: 90 });
        this.tone({ type: 'sawtooth', from: 190, to: 40, duration: 0.5, gain: 0.22 });
        break;
      case 'land':
        this.burst({ duration: 0.22, gain: 0.28, filterFrom: 700, filterTo: 110 });
        this.tone({ type: 'sine', from: 130, to: 60, duration: 0.2, gain: 0.2 });
        break;
      case 'jump':
        this.tone({ type: 'sine', from: 300, to: 620, duration: 0.16, gain: 0.14 });
        break;
      case 'boost':
        this.burst({ duration: 0.4, gain: 0.2, filterFrom: 400, filterTo: 2600 });
        this.tone({ type: 'sawtooth', from: 220, to: 720, duration: 0.35, gain: 0.14 });
        break;
      case 'brake':
        this.burst({ duration: 0.3, gain: 0.16, filterFrom: 2600, filterTo: 1400 });
        break;
      case 'levelComplete': {
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
        notes.forEach((f, i) => {
          this.tone({ type: 'triangle', from: f, duration: 0.34, gain: 0.2, delay: i * 0.11 });
          this.tone({ type: 'square', from: f / 2, duration: 0.3, gain: 0.07, delay: i * 0.11 });
        });
        break;
      }
      case 'levelFail':
        [440, 370, 294, 220].forEach((f, i) => {
          this.tone({ type: 'sawtooth', from: f, duration: 0.28, gain: 0.16, delay: i * 0.13 });
        });
        break;
      case 'purchase':
        this.tone({ type: 'triangle', from: 880, duration: 0.1, gain: 0.18 });
        this.tone({ type: 'triangle', from: 1174, duration: 0.18, gain: 0.18, delay: 0.09 });
        break;
      case 'unlock':
        [659, 880, 1046, 1318].forEach((f, i) =>
          this.tone({ type: 'triangle', from: f, duration: 0.24, gain: 0.17, delay: i * 0.09 }),
        );
        break;
      case 'denied':
        this.tone({ type: 'square', from: 200, to: 120, duration: 0.16, gain: 0.16 });
        break;
      default:
        break;
    }
  }

  /* ------------------------------ engine ------------------------------ */

  startEngine(): void {
    if (!this.soundEnabled || this.engineRunning) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    try {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 60;

      const sub = ctx.createOscillator();
      sub.type = 'square';
      sub.frequency.value = 30;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      filter.Q.value = 4;

      const gain = ctx.createGain();
      gain.gain.value = 0.0001;

      const subGain = ctx.createGain();
      subGain.gain.value = 0.35;

      osc.connect(filter);
      sub.connect(subGain).connect(filter);
      filter.connect(gain).connect(this.sfxBus);

      osc.start();
      sub.start();

      this.engineOsc = osc;
      this.engineSub = sub;
      this.engineFilter = filter;
      this.engineGain = gain;
      this.engineRunning = true;
    } catch {
      this.engineRunning = false;
    }
  }

  /**
   * @param rpm    0..1 normalised engine speed
   * @param load   0..1 how hard the engine is being worked
   */
  setEngine(rpm: number, load: number): void {
    if (!this.engineRunning || !this.ctx) return;
    const t = this.ctx.currentTime;
    const clamped = Math.max(0, Math.min(1, rpm));
    try {
      const base = 42 + clamped * 118;
      this.engineOsc?.frequency.setTargetAtTime(base, t, 0.06);
      this.engineSub?.frequency.setTargetAtTime(base / 2, t, 0.06);
      this.engineFilter?.frequency.setTargetAtTime(360 + clamped * 1500, t, 0.08);
      const target = 0.045 + clamped * 0.075 + load * 0.05;
      this.engineGain?.gain.setTargetAtTime(Math.max(0.0001, target), t, 0.08);
    } catch {
      /* ignore */
    }
  }

  stopEngine(): void {
    if (!this.engineRunning) return;
    try {
      this.engineGain?.gain.setTargetAtTime(0.0001, this.ctx?.currentTime ?? 0, 0.05);
      this.engineOsc?.stop((this.ctx?.currentTime ?? 0) + 0.25);
      this.engineSub?.stop((this.ctx?.currentTime ?? 0) + 0.25);
    } catch {
      /* ignore */
    }
    this.engineOsc = null;
    this.engineSub = null;
    this.engineFilter = null;
    this.engineGain = null;
    this.engineRunning = false;
  }

  /* ------------------------------ music ------------------------------- */

  private static readonly BASS = [55, 55, 82.41, 73.42, 65.41, 65.41, 98, 82.41];
  private static readonly LEAD = [
    329.63, 392, 493.88, 440, 392, 329.63, 293.66, 329.63, 392, 493.88, 587.33, 493.88, 440, 392,
    329.63, 293.66,
  ];

  startMusic(): void {
    if (!this.musicEnabled || this.musicTimer !== null) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.musicBus) return;
    this.musicStep = 0;
    this.musicNextTime = ctx.currentTime + 0.1;
    const stepDuration = 0.24;

    const schedule = () => {
      const context = this.ctx;
      if (!context || !this.musicBus) return;
      while (this.musicNextTime < context.currentTime + 0.4) {
        const step = this.musicStep;
        const time = this.musicNextTime;
        // bass
        if (step % 2 === 0) {
          this.musicNote(
            AudioEngine.BASS[(step / 2) % AudioEngine.BASS.length],
            time,
            stepDuration * 1.7,
            'square',
            0.1,
          );
        }
        // lead
        if (step % 2 === 1 || step % 8 === 0) {
          this.musicNote(
            AudioEngine.LEAD[step % AudioEngine.LEAD.length],
            time,
            stepDuration * 0.85,
            'triangle',
            0.055,
          );
        }
        this.musicNextTime += stepDuration;
        this.musicStep = (step + 1) % 64;
      }
    };

    schedule();
    this.musicTimer = window.setInterval(schedule, 180);
  }

  private musicNote(
    freq: number,
    time: number,
    duration: number,
    type: OscillatorType,
    gainValue: number,
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicBus) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.exponentialRampToValueAtTime(gainValue, time + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
      osc.connect(gain).connect(this.musicBus);
      osc.start(time);
      osc.stop(time + duration + 0.05);
    } catch {
      /* ignore */
    }
  }

  stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  get musicPlaying(): boolean {
    return this.musicTimer !== null;
  }

  dispose(): void {
    this.stopMusic();
    this.stopEngine();
    try {
      this.master?.disconnect();
      void this.ctx?.close();
    } catch {
      /* ignore */
    }
    this.ctx = null;
    this.master = null;
    this.sfxBus = null;
    this.musicBus = null;
  }
}

export const audioService = new AudioEngine();

/** Convenience wrapper used by every button in the UI. */
export function playClick(): void {
  audioService.unlock();
  audioService.playSfx('click');
}
