/**
 * Stylish Action Web Audio Engine (Persona 5 × Hades × Solo Leveling inspired)
 * - Separate Music Bus & SFX Bus with independent volume sliders + mute controls
 *   so crisp combat SFX always cut cleanly above the soundtrack.
 * - Normal Battle Music: Persona 5–inspired acid-jazz-rock (syncopated walking/slap bass,
 *   funky muted electric guitar stabs, crisp funk-rock drums, catchy upbeat-tense hook).
 * - Boss / Elite Escalation: Harder, urgent dark-rock boss drive (double-kick, heavy riffs,
 *   soaring lead solo, war-horn swells).
 * - Calm Hub / Main Menu Music: Relaxing chilled lounge electric guitar chord arpeggios
 *   & warm mellow bass pulse.
 * - Realistic combat foley & multi-formant vocal synthesis: enemy death groans,
 *   Isabella & Elena Support Assist battle cries, 1-5 Ogre Warden death roar ("HAAAAAAAAAHHH!!"),
 *   and 1-10 Elena Voss defeated double-gasp ("Aaghh... ahhh...").
 */
import { getAudioAsset } from './contentLoader';

type AudioBus = 'music' | 'sfx';
type StringStyle = 'palm_guitar' | 'lead_guitar' | 'funk_guitar' | 'chill_guitar' | 'bass' | 'slap_bass' | 'chord';
type BgmAssetKey = 'bgm_hub' | 'bgm_battle' | 'bgm_boss';

class AudioFxController {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private shaper: WaveShaperNode | null = null;
  private whiteNoiseBuffer: AudioBuffer | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;
  private brownNoiseBuffer: AudioBuffer | null = null;
  private stringCache: Map<string, AudioBuffer> = new Map();

  // Hybrid Real Audio File Engine (MP3/OGG/WAV drop-in support with automatic synth fallback)
  private sampleBuffers: Map<string, AudioBuffer> = new Map();
  private sampleStatus: Map<string, 'loading' | 'ready' | 'missing'> = new Map();
  private bgmStatus: Map<BgmAssetKey, 'loading' | 'ready' | 'missing'> = new Map();
  private bgmElements: Map<BgmAssetKey, HTMLAudioElement> = new Map();
  private activeBgmKey: BgmAssetKey | null = null;

  private enabled = true;
  private musicVolume = 0.44;
  private sfxVolume = 0.96;
  private musicMuted = false;
  private sfxMuted = false;

  private musicTimer: number | null = null;
  private musicStep = 0;
  private bossMusicActive = false;
  private activeTrack: 'none' | 'hub' | 'battle' = 'none';
  private unlockBound = false;
  private lastPlayedAt: Record<string, number> = {};

  constructor() {
    this.bindAutoUnlock();
  }

  private bindAutoUnlock(): void {
    if (this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = true;
    const unlock = () => {
      const audio = this.getBusOutput('sfx', true);
      if (audio && audio.ctx.state === 'suspended') {
        void audio.ctx.resume();
      }
      if (
        this.activeTrack !== 'none' &&
        this.musicTimer === null &&
        this.activeBgmKey === null &&
        this.enabled &&
        !this.musicMuted
      ) {
        if (this.activeTrack === 'battle') {
          this.startBattleMusic();
        } else if (this.activeTrack === 'hub') {
          this.startHubMusic();
        }
      } else if (this.activeBgmKey) {
        const el = this.bgmElements.get(this.activeBgmKey);
        if (el && el.paused && this.enabled && !this.musicMuted) {
          void el.play().catch(() => undefined);
        }
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });

    // Phones keep playing audio after the app is backgrounded unless we stop it
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        void this.ctx?.suspend();
        for (const el of this.bgmElements.values()) el.pause();
      } else {
        void this.ctx?.resume();
        this.syncHtmlBgmVolume();
      }
    });
  }

  private getTargetHtmlBgmVolume(): number {
    if (!this.enabled || this.musicMuted) return 0;
    return Math.max(0, Math.min(1, this.musicVolume * 0.85));
  }

  private syncHtmlBgmVolume(): void {
    const vol = this.getTargetHtmlBgmVolume();
    for (const [key, el] of this.bgmElements.entries()) {
      if (key === this.activeBgmKey) {
        el.volume = vol;
        if (vol <= 0.001) {
          if (!el.paused) el.pause();
        } else if (el.paused && this.activeTrack !== 'none') {
          void el.play().catch(() => undefined);
        }
      } else {
        el.volume = 0;
        if (!el.paused) el.pause();
      }
    }
  }

  private stopAllHtmlBgm(resetTime = false): void {
    this.activeBgmKey = null;
    for (const el of this.bgmElements.values()) {
      if (!el.paused) el.pause();
      if (resetTime) {
        try {
          el.currentTime = 0;
        } catch {
          // ignore if metadata not loaded
        }
      }
    }
  }

  private async probeBgmFile(key: BgmAssetKey): Promise<void> {
    if (typeof window === 'undefined') return;
    if (this.bgmStatus.has(key)) return;
    const url = getAudioAsset(key);
    if (!url) {
      this.bgmStatus.set(key, 'missing');
      return;
    }
    this.bgmStatus.set(key, 'loading');
    try {
      const res = await fetch(url, { method: 'HEAD' });
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (!res.ok || contentType.includes('text/html') || contentType.includes('application/json')) {
        this.bgmStatus.set(key, 'missing');
        return;
      }
      const el = new Audio(url);
      el.loop = true;
      el.preload = 'auto';
      el.volume = 0;
      this.bgmElements.set(key, el);
      this.bgmStatus.set(key, 'ready');

      // If this track is currently the active wanted track, seamlessly take over from synth!
      const wantedKey = this.getDesiredBgmKey();
      if (wantedKey === key && this.enabled && !this.musicMuted) {
        this.activateHtmlBgm(key);
      }
    } catch {
      this.bgmStatus.set(key, 'missing');
    }
  }

  private getDesiredBgmKey(): BgmAssetKey | null {
    if (this.activeTrack === 'hub') return 'bgm_hub';
    if (this.activeTrack === 'battle') {
      return this.bossMusicActive && this.bgmStatus.get('bgm_boss') === 'ready'
        ? 'bgm_boss'
        : 'bgm_battle';
    }
    return null;
  }

  private activateHtmlBgm(key: BgmAssetKey): boolean {
    const el = this.bgmElements.get(key);
    if (!el || this.bgmStatus.get(key) !== 'ready') return false;
    this.clearMusicTimer();
    for (const [otherKey, otherEl] of this.bgmElements.entries()) {
      if (otherKey !== key) {
        otherEl.volume = 0;
        if (!otherEl.paused) otherEl.pause();
      }
    }
    this.activeBgmKey = key;
    el.volume = this.getTargetHtmlBgmVolume();
    if (el.volume > 0.001) {
      void el.play().catch(() => undefined);
    }
    return true;
  }

  private async preloadSample(audioId: string): Promise<void> {
    if (typeof window === 'undefined' || this.sampleStatus.has(audioId)) return;
    const url = getAudioAsset(audioId);
    if (!url) {
      this.sampleStatus.set(audioId, 'missing');
      return;
    }
    this.sampleStatus.set(audioId, 'loading');
    try {
      const res = await fetch(url);
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (!res.ok || contentType.includes('text/html') || contentType.includes('application/json')) {
        this.sampleStatus.set(audioId, 'missing');
        return;
      }
      const audio = this.getBusOutput('sfx', true);
      if (!audio) {
        this.sampleStatus.delete(audioId);
        return;
      }
      const arr = await res.arrayBuffer();
      const decoded = await audio.ctx.decodeAudioData(arr);
      this.sampleBuffers.set(audioId, decoded);
      this.sampleStatus.set(audioId, 'ready');
    } catch {
      this.sampleStatus.set(audioId, 'missing');
    }
  }

  /**
   * Plays a real dropped-in MP3/OGG/WAV sample through the SFX bus if available.
   * Returns true if played from real file, false if not yet present (triggers synth fallback).
   */
  private tryPlaySample(audioId: string, volume = 1.0, pitchJitter = 0.05): boolean {
    const status = this.sampleStatus.get(audioId);
    if (status === 'missing') return false;
    if (!status) {
      void this.preloadSample(audioId);
      return false;
    }
    if (status !== 'ready') return false;

    const buffer = this.sampleBuffers.get(audioId);
    const audio = this.getBusOutput('sfx');
    if (!buffer || !audio) return false;

    const { ctx, out } = audio;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    if (pitchJitter > 0) {
      src.playbackRate.setValueAtTime(1 + (Math.random() * 2 - 1) * pitchJitter, ctx.currentTime);
    }
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    src.connect(gain);
    gain.connect(out);
    src.start(ctx.currentTime);
    return true;
  }

  private syncBusGains(): void {
    this.syncHtmlBgmVolume();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.musicGain) {
      const targetMusic = this.enabled && !this.musicMuted ? Math.max(0, Math.min(1, this.musicVolume)) * 0.72 : 0;
      this.musicGain.gain.setTargetAtTime(targetMusic, now, 0.03);
    }
    if (this.sfxGain) {
      const targetSfx = this.enabled && !this.sfxMuted ? Math.max(0, Math.min(1, this.sfxVolume)) * 1.18 : 0;
      this.sfxGain.gain.setTargetAtTime(targetSfx, now, 0.02);
    }
  }

  public setEnabled(value: boolean): void {
    this.enabled = value;
    this.syncBusGains();
    if (!value) {
      this.clearMusicTimer();
      this.stopAllHtmlBgm(false);
    } else if (this.activeTrack === 'battle' && !this.musicMuted) {
      this.startBattleMusic();
    } else if (this.activeTrack === 'hub' && !this.musicMuted) {
      this.startHubMusic();
    }
  }

  public setMusicVolume(volume: number): void {
    this.musicVolume = Math.max(0, Math.min(1, volume));
    this.syncBusGains();
  }

  public setSfxVolume(volume: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, volume));
    this.syncBusGains();
  }

  public setMusicMuted(muted: boolean): void {
    this.musicMuted = muted;
    this.syncBusGains();
    if (muted) {
      this.clearMusicTimer();
      this.stopAllHtmlBgm(false);
    } else if (this.enabled && this.activeTrack === 'battle') {
      this.startBattleMusic();
    } else if (this.enabled && this.activeTrack === 'hub') {
      this.startHubMusic();
    }
  }

  public setSfxMuted(muted: boolean): void {
    this.sfxMuted = muted;
    this.syncBusGains();
  }

  public setBossMusicIntensity(active: boolean): void {
    this.bossMusicActive = active;
    if (this.activeTrack === 'battle' && this.enabled && !this.musicMuted) {
      if (active) {
        if (this.bgmStatus.get('bgm_boss') === 'ready') {
          this.activateHtmlBgm('bgm_boss');
        } else if (!this.bgmStatus.has('bgm_boss')) {
          void this.probeBgmFile('bgm_boss');
        }
      } else if (this.bgmStatus.get('bgm_battle') === 'ready') {
        this.activateHtmlBgm('bgm_battle');
      }
    }
  }

  private clearMusicTimer(): void {
    if (this.musicTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private throttle(key: string, minGapMs: number): boolean {
    const now = performance.now();
    const prev = this.lastPlayedAt[key] ?? 0;
    if (now - prev < minGapMs) return false;
    this.lastPlayedAt[key] = now;
    return true;
  }

  private createSoftClipCurve(): Float32Array<ArrayBuffer> {
    const samples = 512;
    const curve = new Float32Array(new ArrayBuffer(samples * 4));
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = Math.tanh(x * 1.45);
    }
    return curve;
  }

  private getBusOutput(bus: AudioBus, allowWhenMuted = false): { ctx: AudioContext; out: AudioNode } | null {
    if (typeof document !== 'undefined' && document.hidden) return null;
    if (typeof window === 'undefined') return null;
    if (!allowWhenMuted) {
      if (!this.enabled) return null;
      if (bus === 'music' && (this.musicMuted || this.musicVolume <= 0.001)) return null;
      if (bus === 'sfx' && (this.sfxMuted || this.sfxVolume <= 0.001)) return null;
    }

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.shaper = this.ctx.createWaveShaper();
      this.shaper.curve = this.createSoftClipCurve();
      this.shaper.oversample = '2x';

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-13, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(16, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(4.5, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.11, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.92, this.ctx.currentTime);

      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.musicGain.connect(this.shaper);
      this.sfxGain.connect(this.shaper);
      this.shaper.connect(this.compressor);
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.syncBusGains();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return {
      ctx: this.ctx,
      out: bus === 'music' ? this.musicGain! : this.sfxGain!,
    };
  }

  private getWhiteNoise(ctx: AudioContext): AudioBuffer {
    if (this.whiteNoiseBuffer && this.whiteNoiseBuffer.sampleRate === ctx.sampleRate) {
      return this.whiteNoiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 1.0);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.whiteNoiseBuffer = buffer;
    return buffer;
  }

  private getPinkNoise(ctx: AudioContext): AudioBuffer {
    if (this.pinkNoiseBuffer && this.pinkNoiseBuffer.sampleRate === ctx.sampleRate) {
      return this.pinkNoiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 1.5);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.13;
      b6 = white * 0.115926;
    }
    this.pinkNoiseBuffer = buffer;
    return buffer;
  }

  private getBrownNoise(ctx: AudioContext): AudioBuffer {
    if (this.brownNoiseBuffer && this.brownNoiseBuffer.sampleRate === ctx.sampleRate) {
      return this.brownNoiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 1.5);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = Math.max(-1, Math.min(1, last * 3.2));
    }
    this.brownNoiseBuffer = buffer;
    return buffer;
  }

  /**
   * Karplus-Strong Physical Plucked String Synthesizer (cached per pitch & style).
   * Supports funky acid-jazz stabs, mellow lounge jazz guitar, slap bass, and aggressive boss rock.
   */
  private getPluckedStringBuffer(
    ctx: AudioContext,
    freq: number,
    style: StringStyle
  ): AudioBuffer {
    const key = `${style}_${Math.round(freq * 10)}`;
    const existing = this.stringCache.get(key);
    if (existing && existing.sampleRate === ctx.sampleRate) return existing;

    const sr = ctx.sampleRate;
    const durSec =
      style === 'funk_guitar'
        ? 0.18
        : style === 'palm_guitar'
        ? 0.24
        : style === 'slap_bass'
        ? 0.32
        : style === 'bass'
        ? 0.42
        : style === 'lead_guitar'
        ? 0.46
        : style === 'chill_guitar'
        ? 0.92
        : 1.15;

    const totalSamples = Math.floor(sr * durSec);
    const period = Math.max(16, Math.round(sr / freq));
    const buffer = ctx.createBuffer(1, totalSamples, sr);
    const out = buffer.getChannelData(0);

    const ring = new Float32Array(period);
    let prevSeed = 0;
    const brightness =
      style === 'bass'
        ? 0.34
        : style === 'chill_guitar'
        ? 0.44
        : style === 'slap_bass'
        ? 0.68
        : style === 'palm_guitar'
        ? 0.56
        : style === 'funk_guitar'
        ? 0.84
        : 0.78;

    for (let i = 0; i < period; i++) {
      const raw = Math.random() * 2 - 1;
      prevSeed = prevSeed * (1 - brightness) + raw * brightness;
      ring[i] = prevSeed;
    }

    const damping =
      style === 'funk_guitar'
        ? 0.948
        : style === 'palm_guitar'
        ? 0.962
        : style === 'slap_bass'
        ? 0.985
        : style === 'bass'
        ? 0.99
        : style === 'lead_guitar'
        ? 0.992
        : style === 'chill_guitar'
        ? 0.993
        : 0.994;

    const drive =
      style === 'chill_guitar'
        ? 1.15
        : style === 'funk_guitar'
        ? 1.65
        : style === 'bass'
        ? 1.4
        : style === 'slap_bass'
        ? 2.15
        : style === 'palm_guitar'
        ? 2.85
        : style === 'lead_guitar'
        ? 3.1
        : 2.1;

    let idx = 0;
    for (let i = 0; i < totalSamples; i++) {
      const nextIdx = (idx + 1) % period;
      const sample = (ring[idx] + ring[nextIdx]) * 0.5 * damping;
      ring[idx] = sample;
      const tailFade =
        i > totalSamples * 0.68 ? 1 - (i - totalSamples * 0.68) / (totalSamples * 0.32) : 1;
      out[i] = Math.tanh(sample * drive) * tailFade;
      idx = nextIdx;
    }

    if (this.stringCache.size > 140) {
      this.stringCache.clear();
    }
    this.stringCache.set(key, buffer);
    return buffer;
  }

  private playGuitarNote(
    freq: number,
    style: StringStyle,
    volume: number,
    delaySec = 0,
    cutoffHz = 2400,
    bus: AudioBus = 'music'
  ): void {
    const audio = this.getBusOutput(bus);
    if (!audio) return;
    const { ctx, out } = audio;
    const start = ctx.currentTime + delaySec;

    const src = ctx.createBufferSource();
    src.buffer = this.getPluckedStringBuffer(ctx, freq, style);

    const cab = ctx.createBiquadFilter();
    cab.type = 'lowpass';
    cab.frequency.setValueAtTime(cutoffHz, start);
    cab.Q.setValueAtTime(style === 'funk_guitar' ? 1.45 : 0.8, start);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, start);

    src.connect(cab);
    cab.connect(gain);
    gain.connect(out);
    src.start(start);
  }

  /** Stylish Persona acid-jazz brass/sax stab (warm filtered reed/horn chord punch) */
  private playJazzBrass(
    freq: number,
    durationSec: number,
    volume: number,
    delaySec = 0,
    bus: AudioBus = 'music'
  ): void {
    const audio = this.getBusOutput(bus);
    if (!audio) return;
    const { ctx, out } = audio;
    const start = ctx.currentTime + delaySec;

    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscB.type = 'sawtooth';
    oscA.frequency.setValueAtTime(freq, start);
    oscB.frequency.setValueAtTime(freq * 1.004, start);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(1850, freq * 3.2), start);
    lp.frequency.exponentialRampToValueAtTime(Math.min(1150, freq * 2.1), start + durationSec);
    lp.Q.setValueAtTime(1.1, start);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.018);
    gain.gain.setValueAtTime(volume * 0.85, start + durationSec * 0.55);
    gain.gain.exponentialRampToValueAtTime(0.0006, start + durationSec);

    oscA.connect(lp);
    oscB.connect(lp);
    lp.connect(gain);
    gain.connect(out);

    oscA.start(start);
    oscB.start(start);
    oscA.stop(start + durationSec + 0.02);
    oscB.stop(start + durationSec + 0.02);
  }

  /** Deep percussive body/drum punch */
  private playSubPunch(
    startFreq: number,
    endFreq: number,
    durationSec: number,
    volume: number,
    delaySec = 0,
    cutoffHz = 260,
    bus: AudioBus = 'sfx'
  ): void {
    const audio = this.getBusOutput(bus);
    if (!audio) return;
    const { ctx, out } = audio;
    const start = ctx.currentTime + delaySec;

    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(Math.max(28, startFreq), start);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(24, endFreq),
      start + Math.min(0.07, durationSec)
    );

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(cutoffHz, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0006, start + durationSec);

    osc.connect(lp);
    lp.connect(gain);
    gain.connect(out);
    osc.start(start);
    osc.stop(start + durationSec + 0.02);
  }

  /** Shaped noise foley generator */
  private playNoise(
    durationSec: number,
    freqStart: number,
    freqEnd: number,
    volume: number,
    filterType: BiquadFilterType = 'bandpass',
    q = 1.2,
    color: 'white' | 'pink' | 'brown' = 'pink',
    delaySec = 0,
    attackSec = 0.008,
    bus: AudioBus = 'sfx'
  ): void {
    const audio = this.getBusOutput(bus);
    if (!audio) return;
    const { ctx, out } = audio;
    const start = ctx.currentTime + delaySec;

    const src = ctx.createBufferSource();
    src.buffer =
      color === 'white'
        ? this.getWhiteNoise(ctx)
        : color === 'brown'
        ? this.getBrownNoise(ctx)
        : this.getPinkNoise(ctx);

    const maxOffset = Math.max(0.01, src.buffer.duration - durationSec - 0.05);
    const offset = Math.random() * maxOffset;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(q, start);
    filter.frequency.setValueAtTime(Math.max(40, freqStart), start);
    if (Math.abs(freqEnd - freqStart) > 8) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), start + durationSec);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + Math.min(attackSec, durationSec * 0.4));
    gain.gain.exponentialRampToValueAtTime(0.0006, start + durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(start, offset, durationSec + 0.03);
  }

  /** Realistic steel ring / blade metallic resonance */
  private playSteelRing(
    baseHz: number,
    durationSec: number,
    volume: number,
    delaySec = 0,
    bus: AudioBus = 'sfx'
  ): void {
    const audio = this.getBusOutput(bus);
    if (!audio) return;
    const { ctx, out } = audio;
    const start = ctx.currentTime + delaySec;

    const ratios = [1.0, 1.47, 2.13];
    for (let i = 0; i < ratios.length; i++) {
      const src = ctx.createBufferSource();
      src.buffer = this.getWhiteNoise(ctx);
      const offset = Math.random() * 0.5;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(baseHz * ratios[i], start);
      bp.Q.setValueAtTime(14 + i * 4, start);

      const gain = ctx.createGain();
      const v = volume * (i === 0 ? 1 : i === 1 ? 0.65 : 0.42);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(v, start + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0005, start + durationSec * (1 - i * 0.16));

      src.connect(bp);
      bp.connect(gain);
      gain.connect(out);
      src.start(start, offset, durationSec + 0.02);
    }
  }

  /** Deep war-horn / dark low-brass swell */
  private playWarHorn(
    freq: number,
    durationSec: number,
    volume: number,
    delaySec = 0,
    bus: AudioBus = 'sfx'
  ): void {
    const audio = this.getBusOutput(bus);
    if (!audio) return;
    const { ctx, out } = audio;
    const start = ctx.currentTime + delaySec;

    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    oscA.type = 'sawtooth';
    oscB.type = 'triangle';
    oscA.frequency.setValueAtTime(freq, start);
    oscB.frequency.setValueAtTime(freq * 1.003, start);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(480, freq * 3.8), start);
    lp.Q.setValueAtTime(0.7, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + Math.min(0.11, durationSec * 0.22));
    gain.gain.setValueAtTime(volume * 0.85, start + durationSec * 0.55);
    gain.gain.exponentialRampToValueAtTime(0.0006, start + durationSec);

    oscA.connect(lp);
    oscB.connect(lp);
    lp.connect(gain);
    gain.connect(out);

    oscA.start(start);
    oscB.start(start);
    oscA.stop(start + durationSec + 0.03);
    oscB.stop(start + durationSec + 0.03);
  }

  /**
   * Calm, Relaxing Hub / Main Menu Lounge Theme ("Beneath the Rift" ~84 BPM)
   * Mellow clean jazz-guitar chord arpeggios (Em9 -> Cmaj7 -> Am9 -> B7) + warm low bass + soft brushed groove.
   */
  public startHubMusic(): void {
    this.activeTrack = 'hub';
    this.bossMusicActive = false;
    this.clearMusicTimer();
    this.stopAllHtmlBgm(false);
    if (!this.enabled || this.musicMuted || typeof window === 'undefined') return;
    if (this.bgmStatus.get('bgm_hub') === 'ready' && this.activateHtmlBgm('bgm_hub')) return;
    if (!this.bgmStatus.has('bgm_hub')) {
      void this.probeBgmFile('bgm_hub');
    }

    // 4-bar chord progression (64 8th-note steps @ 345ms -> ~87 BPM cozy lounge feel)
    // Em9: E3, G3, B3, D4, F#4 | Cmaj7: C3, G3, B3, E4 | Am9: A2, E3, G3, B3, C4 | B7: B2, F#3, A3, D#4
    const chords: number[][] = [
      [164.81, 196.0, 246.94, 293.66, 369.99], // Bar 0: Em9
      [130.81, 196.0, 246.94, 329.63, 293.66], // Bar 1: Cmaj7
      [110.0, 164.81, 196.0, 246.94, 261.63],  // Bar 2: Am9
      [123.47, 185.0, 220.0, 311.13, 246.94],  // Bar 3: B7
    ];
    const bassRoots = [82.41, 65.41, 55.0, 61.74];
    const bassFifths = [123.47, 98.0, 82.41, 92.5];
    const arpPattern = [0, 2, 3, -1, 1, 4, 2, -1]; // Gentle syncopated lounge arpeggio

    this.musicStep = 0;

    this.musicTimer = window.setInterval(() => {
      if (!this.enabled || this.musicMuted || this.activeTrack !== 'hub') {
        this.clearMusicTimer();
        return;
      }
      if (!this.ctx || this.ctx.state !== 'running') return;

      const s32 = this.musicStep % 32;
      const bar = Math.floor(s32 / 8); // 0..3
      const stepInBar = s32 % 8;
      this.musicStep += 1;

      const chord = chords[bar];

      // 1. Mellow clean electric guitar arpeggio
      const arpIdx = arpPattern[stepInBar];
      if (arpIdx >= 0) {
        this.playGuitarNote(chord[arpIdx], 'chill_guitar', 0.125, 0, 1450, 'music');
      }
      // Warm soft chord strum on beat 1 of each bar
      if (stepInBar === 0) {
        this.playGuitarNote(chord[0], 'chill_guitar', 0.095, 0, 1200, 'music');
        this.playGuitarNote(chord[2], 'chill_guitar', 0.08, 0.045, 1300, 'music');
      }

      // 2. Warm finger-plucked mellow bass
      if (stepInBar === 0) {
        this.playGuitarNote(bassRoots[bar], 'bass', 0.16, 0, 560, 'music');
      } else if (stepInBar === 5) {
        this.playGuitarNote(bassFifths[bar], 'bass', 0.11, 0, 520, 'music');
      }

      // 3. Soft lo-fi lounge heartbeat & brushed hi-hat
      if (stepInBar === 0 || stepInBar === 5) {
        this.playSubPunch(82, 36, 0.16, 0.085, 0, 170, 'music');
      }
      if (stepInBar === 2 || stepInBar === 6) {
        this.playNoise(0.055, 2400, 1100, 0.026, 'bandpass', 1.1, 'pink', 0, 0.008, 'music');
      } else if (stepInBar % 2 === 1) {
        this.playNoise(0.025, 5200, 3200, 0.014, 'highpass', 0.9, 'white', 0, 0.004, 'music');
      }
    }, 345);
  }

  public stopHubMusic(): void {
    if (this.activeTrack === 'hub') {
      this.activeTrack = 'none';
      this.clearMusicTimer();
      this.stopAllHtmlBgm(false);
    }
  }

  /**
   * Persona 5–Inspired Stylish Acid-Jazz-Rock Battle Soundtrack (~122 BPM)
   * + Heavy Rock/Metal Boss Escalation (`bossMusicActive = true`)
   *
   * Normal Battle (8-Bar E-Dorian / F#m Acid-Jazz Groove):
   *  - Funky slap/walking bassline with octave pops & chromatic turnarounds
   *  - Crisp off-beat funky electric guitar stabs ("chicka-CHAK!")
   *  - Signature syncopated catchy hook ("dınını dı-dı, dınını dııı, dınını dını dıdıdı dıııııı!")
   *    carried by stylish lead guitar + warm acid-jazz brass accents
   *  - Tight swinging funk-rock drums (kick, cracking snare + ghost notes, sizzling 16th hats)
   *
   * Boss / Elite Mode (`bossMusicActive = true`):
   *  - Shifts into intense *Rivers in the Desert*–style dark rock overdrive!
   *  - Heavy double-kick war-drums, aggressive palm-muted power riffs, blazing lead solo & dark war-horns!
   */
  public startBattleMusic(_theme: 'ruins' | 'sanctum' | 'cathedral' = 'ruins'): void {
    this.activeTrack = 'battle';
    this.clearMusicTimer();
    this.stopAllHtmlBgm(false);
    if (!this.enabled || this.musicMuted || typeof window === 'undefined') return;
    if (!this.bgmStatus.has('bgm_battle')) {
      void this.probeBgmFile('bgm_battle');
    }
    if (!this.bgmStatus.has('bgm_boss')) {
      void this.probeBgmFile('bgm_boss');
    }
    const desired: BgmAssetKey =
      this.bossMusicActive && this.bgmStatus.get('bgm_boss') === 'ready' ? 'bgm_boss' : 'bgm_battle';
    if (this.bgmStatus.get(desired) === 'ready' && this.activateHtmlBgm(desired)) return;

    // Signature Persona 5–inspired catchy syncopated hook (64 steps = 4 bars, Em -> C -> Am -> B7)
    // Rhythmic motif: "da-na-na da-da | da-na-na daaa | da-na-na da-na da-da-da daaaaa!"
    const personaHookA = [
      // Bar 0 (Em7): dı-nı-nı  dı-dı  _  dı-nı-nı  dııı
      329.63, 392.0, 440.0, 0, 493.88, 0, 440.0, 0, 392.0, 440.0, 493.88, 0, 587.33, 0, 0, 0,
      // Bar 1 (Cmaj7): dı-nı-nı  dı-nı  dı-dı-dı  dııııı
      493.88, 440.0, 392.0, 0, 440.0, 392.0, 0, 329.63, 392.0, 440.0, 493.88, 0, 392.0, 0, 0, 0,
      // Bar 2 (Am7): rising stylish answer phrase
      329.63, 392.0, 440.0, 0, 523.25, 0, 493.88, 0, 440.0, 493.88, 523.25, 0, 659.25, 0, 0, 0,
      // Bar 3 (B7#9 turnaround): crisp chromatic drop back into Em
      587.33, 0, 523.25, 493.88, 0, 440.0, 392.0, 0, 369.99, 0, 392.0, 440.0, 493.88, 0, 0, 0,
    ];

    // Section B (Bars 4–7): Stylish Funk-Jazz Breakdown & High-Energy Chorus Variation
    const personaHookB = [
      // Bar 4 (Em9 groovy syncopation)
      659.25, 0, 587.33, 0, 493.88, 587.33, 659.25, 0, 0, 587.33, 493.88, 0, 440.0, 0, 392.0, 0,
      // Bar 5 (Gmaj7 -> F#m7 lift)
      493.88, 0, 587.33, 659.25, 0, 587.33, 493.88, 0, 440.0, 493.88, 587.33, 0, 440.0, 0, 0, 0,
      // Bar 6 (Cmaj7 -> Am7 iconic rapid triplet-feel flourish)
      392.0, 440.0, 493.88, 0, 523.25, 493.88, 440.0, 0, 392.0, 440.0, 523.25, 587.33, 659.25, 0, 0, 0,
      // Bar 7 (B7 fiery turnaround!)
      622.25, 0, 587.33, 0, 493.88, 0, 440.0, 392.0, 369.99, 392.0, 440.0, 493.88, 622.25, 0, 0, 0,
    ];

    // Funky Slap Bassline per bar (16 steps each, Em -> C -> Am -> B7)
    const funkBassBars: number[][] = [
      // Em7: funky octave slap & walkup
      [82.41, 0, 164.81, 0, 0, 82.41, 98.0, 0, 110.0, 0, 123.47, 0, 146.83, 0, 123.47, 98.0],
      // Cmaj7: groovy syncopated pocket
      [65.41, 0, 130.81, 0, 0, 65.41, 82.41, 0, 98.0, 0, 130.81, 0, 123.47, 0, 98.0, 82.41],
      // Am7: punchy slap walk
      [55.0, 0, 110.0, 0, 0, 55.0, 65.41, 0, 73.42, 0, 82.41, 0, 98.0, 0, 82.41, 73.42],
      // B7: chromatic tension drive back to E
      [61.74, 0, 123.47, 0, 61.74, 0, 73.42, 0, 77.78, 0, 82.41, 92.5, 98.0, 0, 110.0, 123.47],
    ];

    // Funky Wah/Clean Electric Guitar chord stab voicings (played on crisp off-beats!)
    const funkChordRoots = [
      [164.81, 246.94, 293.66], // Em7
      [196.0, 246.94, 329.63],  // Cmaj7
      [164.81, 196.0, 261.63],  // Am7
      [185.0, 220.0, 311.13],   // B7
    ];

    // Boss Duel Heavy Dark-Rock Riff & Blazing Lead (E-Phrygian / Em intense drive!)
    const bossRiff = [
      164.81, 0, 164.81, 164.81, 0, 174.61, 164.81, 0, 196.0, 0, 164.81, 0, 146.83, 0, 130.81, 146.83,
      164.81, 0, 164.81, 164.81, 0, 196.0, 220.0, 0, 196.0, 0, 174.61, 0, 164.81, 146.83, 130.81, 0,
    ];
    const bossLead = [
      329.63, 0, 349.23, 329.63, 0, 392.0, 440.0, 0, 493.88, 0, 440.0, 392.0, 349.23, 0, 329.63, 0,
      329.63, 0, 392.0, 0, 493.88, 0, 523.25, 493.88, 440.0, 0, 392.0, 349.23, 329.63, 293.66, 246.94, 0,
    ];

    this.musicStep = 0;

    // 122ms per 16th note (~123 BPM — exact Persona 5 stylish funk-rock groove!)
    this.musicTimer = window.setInterval(() => {
      if (!this.enabled || this.musicMuted || this.activeTrack !== 'battle') {
        this.clearMusicTimer();
        return;
      }
      if (!this.ctx || this.ctx.state !== 'running') return;

      const s128 = this.musicStep % 128;
      const s64 = this.musicStep % 64;
      const s32 = this.musicStep % 32;
      const s16 = this.musicStep % 16;
      const barIn4 = Math.floor(s64 / 16); // 0..3
      const section = Math.floor(s128 / 64); // 0 = Main Persona Hook A, 1 = Funk Chorus B
      this.musicStep += 1;
      const isBoss = this.bossMusicActive;

      if (isBoss) {
        // === BOSS / ELITE HARD ROCK ESCALATION ("Rivers in the Rift") ===
        // Heavy double-kick war-drums
        if (s16 === 0 || s16 === 2 || s16 === 6 || s16 === 8 || s16 === 10 || s16 === 14) {
          this.playSubPunch(134, 38, 0.18, 0.22, 0, 340, 'music');
          this.playNoise(0.014, 2400, 900, 0.045, 'bandpass', 1.4, 'white', 0, 0.001, 'music');
        }
        // Cracking heavy snare + aggressive tom fills on bar 3
        if (barIn4 === 3 && s16 >= 12) {
          const toms: Record<number, number> = { 12: 215, 13: 180, 14: 145, 15: 112 };
          const tp = toms[s16];
          this.playSubPunch(tp, tp * 0.55, 0.11, 0.16, 0, 440, 'music');
          this.playNoise(0.05, 1300, 380, 0.055, 'lowpass', 0.9, 'pink', 0, 0.003, 'music');
        } else if (s16 === 4 || s16 === 12) {
          this.playSubPunch(212, 106, 0.075, 0.14, 0, 460, 'music');
          this.playNoise(0.11, 2600, 820, 0.13, 'bandpass', 0.95, 'white', 0, 0.002, 'music');
        }
        // Driving 8th-note crashing hi-hat
        if (s16 % 2 === 0) {
          const isOpen = s16 === 14 || s16 === 6;
          this.playNoise(
            isOpen ? 0.09 : 0.025,
            isOpen ? 5800 : 7200,
            3400,
            isOpen ? 0.048 : 0.032,
            'highpass',
            0.9,
            'white',
            0,
            0.002,
            'music'
          );
        }
        // Heavy overdriven palm-muted guitar chug + booming bass + blazing lead solo + war-horn
        const rNote = bossRiff[s32];
        if (rNote > 0) {
          this.playGuitarNote(rNote, 'palm_guitar', 0.2, 0, 2900, 'music');
        }
        if (s16 === 0 || s16 === 6 || s16 === 8 || s16 === 14) {
          const bRoot = s32 < 16 ? 82.41 : s32 < 24 ? 65.41 : 61.74;
          this.playGuitarNote(bRoot, 'bass', 0.21, 0, 920, 'music');
        }
        const lNote = bossLead[s32];
        if (lNote > 0) {
          this.playGuitarNote(lNote, 'lead_guitar', 0.135, 0, 3500, 'music');
        }
        if (s32 === 0 || s32 === 16) {
          this.playWarHorn(s32 === 0 ? 82.41 : 65.41, 1.4, 0.11, 0, 'music');
        }
        return;
      }

      // === PERSONA 5–INSPIRED STYLISH ACID-JAZZ-ROCK BATTLE GROOVE ===
      // 1. Tight Funk-Rock Kick Drum
      if (s16 === 0 || s16 === 5 || s16 === 8 || s16 === 10 || (barIn4 === 3 && s16 === 14)) {
        this.playSubPunch(120, 40, 0.15, 0.19, 0, 300, 'music');
        this.playNoise(0.012, 2300, 950, 0.028, 'bandpass', 1.4, 'white', 0, 0.001, 'music');
      }

      // 2. Crisp Funk Snare + Ghost Notes + End-of-Phrase Fill
      if (barIn4 === 3 && s16 >= 13) {
        const toms: Record<number, number> = { 13: 200, 14: 162, 15: 124 };
        const tp = toms[s16];
        this.playSubPunch(tp, tp * 0.58, 0.1, 0.13, 0, 420, 'music');
        this.playNoise(0.045, 1600, 480, 0.045, 'bandpass', 1.0, 'pink', 0, 0.002, 'music');
      } else if (s16 === 4 || s16 === 12) {
        // Snappy tight funk snare
        this.playSubPunch(225, 118, 0.065, 0.11, 0, 480, 'music');
        this.playNoise(0.095, 2900, 960, 0.1, 'bandpass', 1.0, 'white', 0, 0.002, 'music');
      } else if (s16 === 7 || s16 === 15) {
        // Subtle funky ghost-note snare tap
        this.playNoise(0.032, 2600, 1200, 0.03, 'bandpass', 1.4, 'white', 0, 0.002, 'music');
      }

      // 3. Sizzling Acid-Jazz 16th-Note Hi-Hat Pocket
      if (s16 % 2 === 0 || s16 === 7 || s16 === 15) {
        const isOpen = s16 === 6 || s16 === 14;
        this.playNoise(
          isOpen ? 0.085 : 0.02,
          isOpen ? 6200 : 7600,
          3800,
          isOpen ? 0.038 : s16 % 2 === 0 ? 0.024 : 0.015,
          'highpass',
          0.9,
          'white',
          0,
          0.002,
          'music'
        );
      }

      // 4. Funky Slap/Walking Bassline (the heart of Persona's groove!)
      const bassNote = funkBassBars[barIn4][s16];
      if (bassNote > 0) {
        const isOctavePop = s16 === 2 || s16 === 10 || s16 === 14;
        this.playGuitarNote(
          bassNote,
          isOctavePop ? 'slap_bass' : 'bass',
          isOctavePop ? 0.175 : 0.195,
          0,
          isOctavePop ? 1450 : 880,
          'music'
        );
      }

      // 5. Crisp Funky Off-Beat Electric Guitar Stabs ("chicka-CHAK!")
      if (s16 === 2 || s16 === 6 || s16 === 10 || s16 === 14 || (section === 1 && s16 === 11)) {
        const voicing = funkChordRoots[barIn4];
        const accent = s16 === 6 || s16 === 14;
        this.playGuitarNote(voicing[0], 'funk_guitar', accent ? 0.115 : 0.075, 0, accent ? 2800 : 1850, 'music');
        this.playGuitarNote(voicing[1], 'funk_guitar', accent ? 0.095 : 0.06, 0.006, accent ? 3100 : 2100, 'music');
        if (accent) {
          this.playGuitarNote(voicing[2], 'funk_guitar', 0.08, 0.012, 3300, 'music');
        }
      }

      // 6. Signature Persona Syncopated Lead Hook + Stylish Acid-Jazz Brass Accents
      const hookNote = section === 0 ? personaHookA[s64] : personaHookB[s64];
      if (hookNote > 0) {
        this.playGuitarNote(hookNote, 'lead_guitar', 0.11, 0, 3100, 'music');
        // Accent long/strong hook hits with warm Persona brass punch!
        const nextNote = (section === 0 ? personaHookA : personaHookB)[(s64 + 1) % 64];
        if (nextNote === 0 && (s16 === 4 || s16 === 12 || s16 === 0)) {
          this.playJazzBrass(hookNote * 0.5, 0.24, 0.062, 0, 'music');
        }
      }
    }, 122);
  }

  public stopBattleMusic(): void {
    this.bossMusicActive = false;
    if (this.activeTrack === 'battle') {
      this.activeTrack = 'none';
      this.clearMusicTimer();
      this.stopAllHtmlBgm(true);
    }
  }

  public uiClick(): void {
    if (!this.throttle('ui', 40)) return;
    if (this.tryPlaySample('sfx_ui_click', 0.65, 0.03)) return;
    this.playNoise(0.018, 2200, 800, 0.075, 'bandpass', 2.0, 'white', 0, 0.002, 'sfx');
    this.playSubPunch(170, 80, 0.022, 0.045, 0, 280, 'sfx');
  }

  /** Realistic throwing knife / dagger blade slice through air */
  public daggerThrow(): void {
    if (!this.throttle('dagger', 105)) return;
    if (this.tryPlaySample('sfx_dagger_throw', 0.72, 0.08)) return;
    const j = 0.9 + Math.random() * 0.2;
    this.playNoise(0.075, 3400 * j, 950 * j, 0.105, 'bandpass', 1.35, 'pink', 0, 0.01, 'sfx');
    this.playSteelRing(3600 * j, 0.045, 0.036, 0.004, 'sfx');
  }

  /** Realistic kinetic dash / wind-shear displacement */
  public dash(): void {
    if (!this.throttle('dash', 130)) return;
    if (this.tryPlaySample('sfx_dash', 0.85, 0.05)) return;
    this.playNoise(0.16, 480, 2200, 0.17, 'bandpass', 1.0, 'pink', 0, 0.015, 'sfx');
    this.playNoise(0.14, 2400, 620, 0.095, 'bandpass', 1.2, 'white', 0.045, 0.01, 'sfx');
    this.playSubPunch(125, 42, 0.14, 0.13, 0, 260, 'sfx');
  }

  /** Realistic physical blade/flesh impact */
  public enemyHit(): void {
    if (!this.throttle('hit', 55)) return;
    if (this.tryPlaySample('sfx_hit', 0.68, 0.1)) return;
    const j = 0.88 + Math.random() * 0.24;
    this.playNoise(0.032, 2600 * j, 680, 0.095, 'bandpass', 1.2, 'white', 0, 0.002, 'sfx');
    this.playSubPunch(130 * j, 48, 0.055, 0.12, 0, 240, 'sfx');
  }

  /** Realistic heavy critical slash + steel bite */
  public critHit(): void {
    if (!this.throttle('crit', 70)) return;
    if (this.tryPlaySample('sfx_crit', 0.88, 0.06)) return;
    const j = 0.92 + Math.random() * 0.16;
    this.playSubPunch(165 * j, 42, 0.095, 0.18, 0, 320, 'sfx');
    this.playNoise(0.068, 3100 * j, 750, 0.15, 'bandpass', 1.3, 'white', 0, 0.003, 'sfx');
    this.playSteelRing(2950 * j, 0.09, 0.082, 0.003, 'sfx');
  }

  /** Heavy seismic ground smash + flying stone debris */
  public slamImpact(): void {
    if (!this.throttle('slam', 90)) return;
    if (this.tryPlaySample('sfx_slam', 0.95, 0.05)) return;
    this.playSubPunch(120, 28, 0.36, 0.27, 0, 280, 'sfx');
    this.playNoise(0.32, 520, 90, 0.23, 'lowpass', 0.9, 'brown', 0, 0.006, 'sfx');
    this.playNoise(0.09, 1500, 380, 0.12, 'bandpass', 1.3, 'white', 0.015, 0.004, 'sfx');
    this.playNoise(0.08, 1100, 280, 0.08, 'bandpass', 1.5, 'pink', 0.075, 0.005, 'sfx');
    this.playNoise(0.07, 920, 240, 0.055, 'bandpass', 1.6, 'pink', 0.135, 0.005, 'sfx');
  }

  /** Crisp steel-off-stone ricochet */
  public wallRicochet(): void {
    if (!this.throttle('wall', 75)) return;
    const j = 0.9 + Math.random() * 0.2;
    this.playNoise(0.025, 3800 * j, 1400, 0.055, 'bandpass', 2.4, 'white', 0, 0.002, 'sfx');
    this.playSteelRing(4100 * j, 0.065, 0.048, 0, 'sfx');
  }

  /** Realistic Elemental Foley */
  public elementalHit(element: 'Physical' | 'Fire' | 'Water' | 'Earth' | 'Wind'): void {
    if (element === 'Physical') {
      this.enemyHit();
      return;
    }
    if (!this.throttle(`el_${element}`, 68)) return;
    const sampleId =
      element === 'Fire'
        ? 'sfx_fire'
        : element === 'Water'
        ? 'sfx_water'
        : element === 'Earth'
        ? 'sfx_earth'
        : 'sfx_wind';
    if (this.tryPlaySample(sampleId, 0.82, 0.07)) return;
    const j = 0.9 + Math.random() * 0.2;

    if (element === 'Fire') {
      this.playNoise(0.16, 320 * j, 1080 * j, 0.15, 'bandpass', 0.85, 'brown', 0, 0.014, 'sfx');
      this.playNoise(0.14, 1100 * j, 260, 0.12, 'bandpass', 1.0, 'pink', 0.02, 0.01, 'sfx');
      for (let i = 0; i < 3; i++) {
        this.playNoise(
          0.011,
          4400 + Math.random() * 2400,
          2800,
          0.06,
          'highpass',
          1.2,
          'white',
          0.012 + i * 0.028 + Math.random() * 0.015,
          0.001,
          'sfx'
        );
      }
      this.playSubPunch(95, 38, 0.08, 0.09, 0, 220, 'sfx');
    } else if (element === 'Water') {
      this.playNoise(0.18, 1850 * j, 380, 0.15, 'bandpass', 1.15, 'pink', 0, 0.012, 'sfx');
      this.playNoise(0.14, 3400 * j, 1150, 0.08, 'highpass', 0.85, 'white', 0.014, 0.008, 'sfx');
      this.playNoise(0.028, 720 * j, 1150 * j, 0.075, 'bandpass', 3.2, 'white', 0.012, 0.003, 'sfx');
      this.playNoise(0.026, 980 * j, 1420 * j, 0.065, 'bandpass', 3.2, 'white', 0.048, 0.003, 'sfx');
    } else if (element === 'Earth') {
      this.playSubPunch(102 * j, 30, 0.18, 0.21, 0, 240, 'sfx');
      this.playNoise(0.065, 1350 * j, 260, 0.15, 'bandpass', 1.1, 'brown', 0, 0.004, 'sfx');
      this.playNoise(0.14, 480, 110, 0.15, 'lowpass', 0.85, 'brown', 0.015, 0.006, 'sfx');
      this.playNoise(0.045, 1650 * j, 520, 0.075, 'bandpass', 1.8, 'white', 0.045, 0.003, 'sfx');
      this.playNoise(0.04, 1200 * j, 360, 0.06, 'bandpass', 1.9, 'pink', 0.095, 0.003, 'sfx');
    } else if (element === 'Wind') {
      this.playNoise(0.16, 620 * j, 2450 * j, 0.13, 'bandpass', 2.0, 'pink', 0, 0.025, 'sfx');
      this.playNoise(0.14, 2600 * j, 820 * j, 0.095, 'bandpass', 1.8, 'pink', 0.04, 0.015, 'sfx');
      this.playNoise(0.11, 4200 * j, 2600, 0.05, 'highpass', 0.9, 'white', 0.01, 0.01, 'sfx');
    }
  }

  /**
   * Formant-synthesized organic enemy death groan ("aaagh / eghhh / uuugh").
   */
  public enemyDeathVoice(tier: 'mob' | 'heavy' | 'boss' = 'mob'): void {
    if (tier === 'mob') {
      if (Math.random() > 0.22) return;
      if (!this.throttle('mob_voice', 1550)) return;
    } else if (tier === 'heavy') {
      if (!this.throttle('heavy_voice', 650)) return;
    }
    if (this.tryPlaySample('voice_enemy_death', tier === 'mob' ? 0.72 : 0.9, 0.12)) return;

    const audio = this.getBusOutput('sfx');
    if (!audio) return;
    const { ctx, out } = audio;
    const start = ctx.currentTime;

    const vowels: Array<[number, number, number]> = [
      [730, 1120, 2440],
      [540, 1820, 2480],
      [450, 960, 2240],
      [660, 1280, 2360],
    ];
    const [f1, f2, f3] = vowels[Math.floor(Math.random() * vowels.length)];

    const isDeep = tier === 'boss' || tier === 'heavy';
    const dur = tier === 'boss' ? 0.56 : tier === 'heavy' ? 0.38 : 0.24 + Math.random() * 0.11;
    const startPitch =
      tier === 'boss'
        ? 102 + Math.random() * 14
        : tier === 'heavy'
        ? 118 + Math.random() * 20
        : 148 + Math.random() * 58;
    const endPitch = startPitch * (0.56 + Math.random() * 0.12);
    const vol = tier === 'boss' ? 0.24 : tier === 'heavy' ? 0.16 : 0.12;

    const glottal = ctx.createOscillator();
    glottal.type = 'sawtooth';
    glottal.frequency.setValueAtTime(startPitch, start);
    glottal.frequency.exponentialRampToValueAtTime(Math.max(42, endPitch), start + dur);

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.setValueAtTime(24 + Math.random() * 12, start);
    lfoGain.gain.setValueAtTime(startPitch * 0.06, start);
    lfo.connect(lfoGain);
    lfoGain.connect(glottal.frequency);

    const breath = ctx.createBufferSource();
    breath.buffer = this.getPinkNoise(ctx);
    const breathGain = ctx.createGain();
    breathGain.gain.setValueAtTime(isDeep ? 0.44 : 0.36, start);
    breath.connect(breathGain);

    const sourceBus = ctx.createGain();
    sourceBus.gain.setValueAtTime(0.0001, start);
    sourceBus.gain.linearRampToValueAtTime(vol, start + 0.028);
    sourceBus.gain.setValueAtTime(vol * 0.9, start + dur * 0.35);
    sourceBus.gain.exponentialRampToValueAtTime(0.0006, start + dur);

    glottal.connect(sourceBus);
    breathGain.connect(sourceBus);

    const formantSpecs: Array<[number, number, number]> = [
      [f1 * (isDeep ? 0.88 : 1.0), 5.5, 1.0],
      [f2 * (isDeep ? 0.9 : 1.0), 7.0, 0.65],
      [f3, 9.0, 0.28],
    ];

    for (const [freq, q, gainMult] of formantSpecs) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(freq, start);
      bp.frequency.exponentialRampToValueAtTime(freq * 0.84, start + dur);
      bp.Q.setValueAtTime(q, start);

      const fg = ctx.createGain();
      fg.gain.setValueAtTime(gainMult, start);

      sourceBus.connect(bp);
      bp.connect(fg);
      fg.connect(out);
    }

    glottal.start(start);
    lfo.start(start);
    breath.start(start, Math.random() * 0.5, dur + 0.05);
    glottal.stop(start + dur + 0.04);
    lfo.stop(start + dur + 0.04);
  }

  /**
   * Signature Boss Defeat Voices:
   * - 'alpha' (1-5 Sanctum Warden Giant Ogre): Colossal guttural roar ("HAAAAAAAAAHHH!!")
   * - 'elena' (1-10 Elena Voss): Dramatic pained female warrior double-gasp ("Aaghh... ahhh...")
   */
  public bossDefeatVoice(kind: 'alpha' | 'elena'): void {
    const sampleId = kind === 'elena' ? 'voice_boss_elena_death' : 'voice_boss_ogre_death';
    if (this.tryPlaySample(sampleId, 1.0, 0.02)) return;
    const audio = this.getBusOutput('sfx');
    if (!audio) return;
    const { ctx, out } = audio;

    if (kind === 'alpha') {
      const start = ctx.currentTime;
      const dur = 0.96;

      // Initial massive breath surge ("H...")
      this.playNoise(0.14, 980, 420, 0.18, 'bandpass', 1.1, 'brown', 0, 0.02, 'sfx');

      // Dual-layered guttural giant vocal cords (sub-octave chest rasp + main roar)
      const gMain = ctx.createOscillator();
      const gSub = ctx.createOscillator();
      gMain.type = 'sawtooth';
      gSub.type = 'sawtooth';
      gMain.frequency.setValueAtTime(94, start);
      gMain.frequency.linearRampToValueAtTime(106, start + 0.14);
      gMain.frequency.exponentialRampToValueAtTime(44, start + dur);
      gSub.frequency.setValueAtTime(52, start);
      gSub.frequency.exponentialRampToValueAtTime(28, start + dur);

      // Heavy monstrous vocal rasp modulation
      const rasp = ctx.createOscillator();
      const raspGain = ctx.createGain();
      rasp.frequency.setValueAtTime(29, start);
      raspGain.gain.setValueAtTime(11, start);
      rasp.connect(raspGain);
      raspGain.connect(gMain.frequency);

      const roarBreath = ctx.createBufferSource();
      roarBreath.buffer = this.getPinkNoise(ctx);
      const breathGain = ctx.createGain();
      breathGain.gain.setValueAtTime(0.62, start);
      roarBreath.connect(breathGain);

      const sourceBus = ctx.createGain();
      sourceBus.gain.setValueAtTime(0.0001, start);
      sourceBus.gain.linearRampToValueAtTime(0.32, start + 0.06);
      sourceBus.gain.setValueAtTime(0.3, start + dur * 0.5);
      sourceBus.gain.exponentialRampToValueAtTime(0.0008, start + dur);

      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(0.65, start);

      gMain.connect(sourceBus);
      gSub.connect(subGain);
      subGain.connect(sourceBus);
      breathGain.connect(sourceBus);

      // Wide giant open-mouth "HAAAAAAAHHH" formants
      const formants: Array<[number, number, number, number]> = [
        [660, 480, 4.2, 1.15],
        [1140, 820, 5.5, 0.85],
        [2180, 1650, 7.0, 0.35],
      ];
      for (const [fStart, fEnd, q, mult] of formants) {
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(fStart, start);
        bp.frequency.exponentialRampToValueAtTime(fEnd, start + dur);
        bp.Q.setValueAtTime(q, start);

        const fg = ctx.createGain();
        fg.gain.setValueAtTime(mult, start);

        sourceBus.connect(bp);
        bp.connect(fg);
        fg.connect(out);
      }

      gMain.start(start);
      gSub.start(start);
      rasp.start(start);
      roarBreath.start(start, Math.random() * 0.3, dur + 0.06);
      gMain.stop(start + dur + 0.05);
      gSub.stop(start + dur + 0.05);
      rasp.stop(start + dur + 0.05);

      // Ground tremor as the giant falls
      this.playSubPunch(88, 24, 0.5, 0.25, 0.42, 220, 'sfx');
      return;
    }

    // Elena Voss: Dramatic pained female warrior double-gasp ("Aaghh... ahhh...")
    const triggerFemaleGroan = (
      delaySec: number,
      durSec: number,
      pitchStart: number,
      pitchEnd: number,
      f1: number,
      f2: number,
      volume: number
    ) => {
      const start = ctx.currentTime + delaySec;

      // Sharp pained exhale aspiration
      this.playNoise(0.05, 2400, 1300, volume * 0.45, 'bandpass', 1.4, 'white', delaySec, 0.006, 'sfx');

      const glottal = ctx.createOscillator();
      glottal.type = 'sawtooth';
      glottal.frequency.setValueAtTime(pitchStart, start);
      glottal.frequency.exponentialRampToValueAtTime(Math.max(135, pitchEnd), start + durSec);

      const vib = ctx.createOscillator();
      const vibGain = ctx.createGain();
      vib.frequency.setValueAtTime(22, start);
      vibGain.gain.setValueAtTime(pitchStart * 0.045, start);
      vib.connect(vibGain);
      vibGain.connect(glottal.frequency);

      const breath = ctx.createBufferSource();
      breath.buffer = this.getPinkNoise(ctx);
      const breathGain = ctx.createGain();
      breathGain.gain.setValueAtTime(0.45, start);
      breath.connect(breathGain);

      const sourceBus = ctx.createGain();
      sourceBus.gain.setValueAtTime(0.0001, start);
      sourceBus.gain.linearRampToValueAtTime(volume, start + 0.032);
      sourceBus.gain.setValueAtTime(volume * 0.86, start + durSec * 0.42);
      sourceBus.gain.exponentialRampToValueAtTime(0.0006, start + durSec);

      glottal.connect(sourceBus);
      breathGain.connect(sourceBus);

      const formants: Array<[number, number, number]> = [
        [f1, 5.2, 1.05],
        [f2, 6.8, 0.74],
        [2860, 9.0, 0.32],
      ];
      for (const [freq, q, mult] of formants) {
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(freq, start);
        bp.frequency.exponentialRampToValueAtTime(freq * 0.86, start + durSec);
        bp.Q.setValueAtTime(q, start);

        const fg = ctx.createGain();
        fg.gain.setValueAtTime(mult, start);

        sourceBus.connect(bp);
        bp.connect(fg);
        fg.connect(out);
      }

      glottal.start(start);
      vib.start(start);
      breath.start(start, Math.random() * 0.5, durSec + 0.05);
      glottal.stop(start + durSec + 0.04);
      vib.stop(start + durSec + 0.04);
    };

    // Beat 1: Sharp staggered "Aaghh...!"
    triggerFemaleGroan(0.0, 0.34, 345, 220, 820, 1440, 0.25);
    // Beat 2: Kneeling defeated exhale "...ahhhh..."
    triggerFemaleGroan(0.39, 0.48, 275, 168, 760, 1290, 0.22);
  }

  /**
   * Personality-matched Support Assist Vocal Battle Cries:
   * - Isabella Brooks: Fierce heroic female "HI-YAAAH!!"
   * - Elena Voss: Cold lethal twin-blade "HAAH! — YAAAH!"
   */
  public assistVoice(assistId: 'isabella_brooks' | 'elena_voss'): void {
    const sampleId = assistId === 'elena_voss' ? 'voice_elena_assist' : 'voice_isabella_assist';
    if (this.tryPlaySample(sampleId, 0.95, 0.02)) return;
    const audio = this.getBusOutput('sfx');
    if (!audio) return;
    const { ctx, out } = audio;

    const triggerSyllable = (opts: {
      delaySec: number;
      durSec: number;
      pitchStart: number;
      pitchPeak: number;
      pitchEnd: number;
      f1Start: number;
      f1End: number;
      f2Start: number;
      f2End: number;
      f3: number;
      volume: number;
      aspirationSec: number;
    }) => {
      const start = ctx.currentTime + opts.delaySec;
      const dur = opts.durSec;

      if (opts.aspirationSec > 0) {
        this.playNoise(
          opts.aspirationSec,
          2600,
          1700,
          opts.volume * 0.52,
          'bandpass',
          1.4,
          'white',
          opts.delaySec,
          0.005,
          'sfx'
        );
      }

      const vStart = start + opts.aspirationSec * 0.65;
      const glottal = ctx.createOscillator();
      glottal.type = 'sawtooth';
      glottal.frequency.setValueAtTime(opts.pitchStart, vStart);
      glottal.frequency.linearRampToValueAtTime(opts.pitchPeak, vStart + dur * 0.24);
      glottal.frequency.exponentialRampToValueAtTime(Math.max(120, opts.pitchEnd), vStart + dur);

      const vib = ctx.createOscillator();
      const vibGain = ctx.createGain();
      vib.frequency.setValueAtTime(28, vStart);
      vibGain.gain.setValueAtTime(opts.pitchPeak * 0.032, vStart);
      vib.connect(vibGain);
      vibGain.connect(glottal.frequency);

      const breath = ctx.createBufferSource();
      breath.buffer = this.getPinkNoise(ctx);
      const breathGain = ctx.createGain();
      breathGain.gain.setValueAtTime(0.32, vStart);
      breath.connect(breathGain);

      const sourceBus = ctx.createGain();
      sourceBus.gain.setValueAtTime(0.0001, vStart);
      sourceBus.gain.linearRampToValueAtTime(opts.volume, vStart + 0.024);
      sourceBus.gain.setValueAtTime(opts.volume * 0.92, vStart + dur * 0.45);
      sourceBus.gain.exponentialRampToValueAtTime(0.0006, vStart + dur);

      glottal.connect(sourceBus);
      breathGain.connect(sourceBus);

      const formants: Array<[number, number, number, number]> = [
        [opts.f1Start, opts.f1End, 5.5, 1.0],
        [opts.f2Start, opts.f2End, 7.2, 0.72],
        [opts.f3, opts.f3 * 0.95, 9.5, 0.34],
      ];

      for (const [fStart, fEnd, q, gainMult] of formants) {
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(fStart, vStart);
        bp.frequency.exponentialRampToValueAtTime(Math.max(200, fEnd), vStart + dur * 0.36);
        bp.Q.setValueAtTime(q, vStart);

        const fg = ctx.createGain();
        fg.gain.setValueAtTime(gainMult, vStart);

        sourceBus.connect(bp);
        bp.connect(fg);
        fg.connect(out);
      }

      glottal.start(vStart);
      vib.start(vStart);
      breath.start(vStart, Math.random() * 0.5, dur + 0.05);
      glottal.stop(vStart + dur + 0.04);
      vib.stop(vStart + dur + 0.04);
    };

    if (assistId === 'isabella_brooks') {
      triggerSyllable({
        delaySec: 0,
        durSec: 0.38,
        pitchStart: 355,
        pitchPeak: 445,
        pitchEnd: 320,
        f1Start: 340,
        f1End: 860,
        f2Start: 2580,
        f2End: 1410,
        f3: 3050,
        volume: 0.23,
        aspirationSec: 0.036,
      });
    } else {
      triggerSyllable({
        delaySec: 0,
        durSec: 0.145,
        pitchStart: 295,
        pitchPeak: 315,
        pitchEnd: 225,
        f1Start: 720,
        f1End: 780,
        f2Start: 1320,
        f2End: 1220,
        f3: 2780,
        volume: 0.19,
        aspirationSec: 0.025,
      });
      triggerSyllable({
        delaySec: 0.135,
        durSec: 0.27,
        pitchStart: 305,
        pitchPeak: 385,
        pitchEnd: 245,
        f1Start: 380,
        f1End: 820,
        f2Start: 2350,
        f2End: 1320,
        f3: 2880,
        volume: 0.22,
        aspirationSec: 0.02,
      });
    }
  }

  /** Solo-Leveling-style Overdrive Ignition */
  public overdriveIgnite(): void {
    if (this.tryPlaySample('sfx_overdrive', 0.95, 0.02)) return;
    this.playSubPunch(140, 28, 0.42, 0.27, 0, 300, 'sfx');
    this.playNoise(0.36, 260, 1900, 0.21, 'bandpass', 0.9, 'brown', 0, 0.02, 'sfx');
    this.playNoise(0.28, 2800, 620, 0.14, 'bandpass', 1.1, 'pink', 0.05, 0.015, 'sfx');
    this.playSteelRing(2750, 0.26, 0.12, 0.015, 'sfx');
  }

  /** Tactical supply / medkit / magnet pickup */
  public supplyPickup(kind: 'medkit' | 'magnet' | 'supply_pod' = 'supply_pod'): void {
    if (kind === 'magnet') {
      this.playSubPunch(110, 48, 0.24, 0.16, 0, 280, 'sfx');
      this.playNoise(0.26, 420, 2400, 0.12, 'bandpass', 1.6, 'pink', 0, 0.03, 'sfx');
    } else if (kind === 'medkit') {
      this.playNoise(0.02, 2400, 1100, 0.08, 'bandpass', 2.0, 'white', 0, 0.002, 'sfx');
      this.playNoise(0.18, 3600, 1200, 0.1, 'bandpass', 1.4, 'pink', 0.025, 0.015, 'sfx');
      this.playSubPunch(125, 62, 0.11, 0.095, 0.01, 260, 'sfx');
    } else {
      this.playSubPunch(135, 52, 0.16, 0.15, 0, 280, 'sfx');
      this.playNoise(0.05, 1900, 620, 0.095, 'bandpass', 1.5, 'white', 0.01, 0.003, 'sfx');
      this.playSteelRing(2100, 0.16, 0.075, 0.02, 'sfx');
    }
  }

  public fusionBurst(): void {
    if (this.tryPlaySample('sfx_overdrive', 0.9, 0.05)) return;
    this.playSubPunch(138, 28, 0.42, 0.26, 0, 280, 'sfx');
    this.playNoise(0.36, 1900, 220, 0.2, 'bandpass', 0.9, 'pink', 0.01, 0.012, 'sfx');
    this.playSteelRing(2200, 0.24, 0.095, 0.015, 'sfx');
  }

  public bossAlert(): void {
    if (this.tryPlaySample('sfx_boss_alert', 0.95, 0)) return;
    this.playSubPunch(102, 26, 0.52, 0.27, 0, 260, 'sfx');
    this.playWarHorn(82.41, 0.95, 0.2, 0.01, 'sfx');
    this.playWarHorn(123.47, 0.85, 0.14, 0.07, 'sfx');
    this.playSteelRing(1040, 0.45, 0.095, 0.02, 'sfx');
    this.playNoise(0.36, 620, 120, 0.12, 'lowpass', 1.0, 'brown', 0.02, 0.02, 'sfx');
  }

  public warningPing(isBoss = false): void {
    this.playSubPunch(isBoss ? 92 : 118, 36, 0.24, isBoss ? 0.19 : 0.12, 0, 280, 'sfx');
    this.playSteelRing(isBoss ? 1180 : 1720, 0.22, isBoss ? 0.1 : 0.065, 0, 'sfx');
  }

  /** Feather-light non-musical XP absorption rustle */
  public xpPickup(): void {
    if (!this.throttle('xp', 110)) return;
    const j = 0.92 + Math.random() * 0.16;
    this.playNoise(0.016, 4800 * j, 2600, 0.024, 'bandpass', 2.4, 'white', 0, 0.002, 'sfx');
  }

  /** Clean, subtle tactical AURA lock-in shimmer (zero guitar chord or retro melody!) */
  public levelUp(): void {
    if (this.tryPlaySample('sfx_level_up', 0.85, 0.02)) return;
    this.playSubPunch(108, 48, 0.14, 0.12, 0, 220, 'sfx');
    this.playNoise(0.16, 1200, 3800, 0.075, 'bandpass', 1.8, 'pink', 0, 0.02, 'sfx');
    this.playSteelRing(2680, 0.14, 0.055, 0.015, 'sfx');
  }

  /** Wide steel sword / twin-katana cleave */
  public assistSlash(isTwinBlade = false): void {
    if (this.tryPlaySample('sfx_assist_slash', 0.95, 0.04)) return;
    this.playNoise(0.26, 3600, 360, 0.24, 'bandpass', 1.0, 'pink', 0.015, 0.012, 'sfx');
    this.playSteelRing(2480, 0.22, 0.13, 0.005, 'sfx');
    this.playSubPunch(135, 34, 0.3, 0.23, 0.02, 300, 'sfx');
    if (isTwinBlade) {
      this.playNoise(0.24, 4200, 420, 0.2, 'bandpass', 1.1, 'pink', 0.125, 0.012, 'sfx');
      this.playSteelRing(3120, 0.22, 0.12, 0.115, 'sfx');
      this.playSubPunch(118, 32, 0.26, 0.19, 0.13, 280, 'sfx');
    }
  }

  public riftSeal(): void {
    if (this.tryPlaySample('sfx_rift_seal', 0.95, 0)) return;
    this.playSubPunch(108, 28, 0.55, 0.26, 0, 260, 'sfx');
    this.playNoise(0.45, 700, 2900, 0.13, 'bandpass', 1.1, 'pink', 0.02, 0.05, 'sfx');
    this.playGuitarNote(82.41, 'chord', 0.19, 0.02, 2200, 'sfx');
    this.playGuitarNote(123.47, 'chord', 0.16, 0.055, 2500, 'sfx');
    this.playGuitarNote(164.81, 'chord', 0.15, 0.09, 2800, 'sfx');
  }

  public awakePrompt(): void {
    this.playSubPunch(95, 30, 0.4, 0.19, 0, 240, 'sfx');
    this.playWarHorn(82.41, 0.85, 0.15, 0, 'sfx');
    this.playSteelRing(1420, 0.35, 0.085, 0.04, 'sfx');
  }

  public awakeBurst(): void {
    if (this.tryPlaySample('sfx_rift_seal', 0.95, 0.04)) return;
    this.playSubPunch(142, 26, 0.62, 0.29, 0, 300, 'sfx');
    this.playNoise(0.48, 3400, 320, 0.22, 'bandpass', 1.0, 'pink', 0.01, 0.015, 'sfx');
    this.playSteelRing(2250, 0.38, 0.14, 0.01, 'sfx');
    this.playGuitarNote(82.41, 'chord', 0.21, 0.02, 2600, 'sfx');
    this.playGuitarNote(164.81, 'chord', 0.18, 0.055, 3000, 'sfx');
    this.playGuitarNote(246.94, 'chord', 0.15, 0.09, 3200, 'sfx');
  }

  /** Torch / brazier flame ignition (1..5) */
  public shrineFlame(step: number): void {
    const idx = Math.max(0, Math.min(4, Math.floor(step) - 1));
    this.playNoise(0.18, 380 + idx * 110, 1400 + idx * 240, 0.15, 'bandpass', 1.0, 'brown', 0, 0.018, 'sfx');
    this.playNoise(0.02, 4800, 2600, 0.065, 'highpass', 1.2, 'white', 0.025, 0.002, 'sfx');
    this.playSubPunch(100 + idx * 8, 42, 0.14, 0.12, 0, 240, 'sfx');
    if (step >= 5) {
      this.playSubPunch(115, 32, 0.36, 0.23, 0.03, 280, 'sfx');
      this.playWarHorn(82.41, 0.6, 0.15, 0.04, 'sfx');
    }
  }

  public shrineComplete(): void {
    if (this.tryPlaySample('sfx_level_up', 0.85, 0.03)) return;
    this.playSubPunch(115, 36, 0.32, 0.2, 0, 260, 'sfx');
    this.playNoise(0.28, 900, 2800, 0.11, 'bandpass', 1.1, 'pink', 0, 0.03, 'sfx');
    this.playSteelRing(2480, 0.2, 0.075, 0.015, 'sfx');
  }

  /** Heavy marble-aegis armor deflect */
  public shieldHit(): void {
    if (!this.throttle('shield_hit', 65)) return;
    const j = 0.92 + Math.random() * 0.16;
    this.playSubPunch(140 * j, 58, 0.065, 0.13, 0, 280, 'sfx');
    this.playNoise(0.045, 2200 * j, 620, 0.1, 'bandpass', 1.8, 'white', 0, 0.002, 'sfx');
    this.playSteelRing(1950 * j, 0.085, 0.09, 0, 'sfx');
  }

  /** Dramatic stone-marble shield shatter + stagger impact */
  public shieldBreak(): void {
    if (this.tryPlaySample('sfx_shield_break', 0.95, 0.03)) return;
    this.playSubPunch(145, 28, 0.44, 0.29, 0, 300, 'sfx');
    this.playNoise(0.34, 4800, 520, 0.21, 'highpass', 1.0, 'white', 0, 0.004, 'sfx');
    this.playNoise(0.28, 1300, 210, 0.19, 'bandpass', 0.95, 'brown', 0.02, 0.008, 'sfx');
    this.playSteelRing(2100, 0.26, 0.14, 0.01, 'sfx');
    this.playNoise(0.08, 1750, 420, 0.105, 'bandpass', 1.5, 'white', 0.09, 0.004, 'sfx');
    this.playNoise(0.07, 1300, 340, 0.085, 'bandpass', 1.6, 'pink', 0.15, 0.004, 'sfx');
  }

  /** Elena Phase II dark war-horn + steel unsheathe shockwave */
  public phaseShift(): void {
    if (this.tryPlaySample('sfx_boss_alert', 0.9, 0.04)) return;
    this.playSubPunch(125, 26, 0.56, 0.29, 0, 300, 'sfx');
    this.playWarHorn(82.41, 0.9, 0.2, 0.02, 'sfx');
    this.playWarHorn(123.47, 0.85, 0.15, 0.08, 'sfx');
    this.playNoise(0.4, 3600, 340, 0.19, 'bandpass', 1.0, 'pink', 0.03, 0.015, 'sfx');
    this.playSteelRing(2650, 0.28, 0.15, 0.04, 'sfx');
  }

  /** Stylish victory power chord + deep war-drum */
  public victory(): void {
    if (this.tryPlaySample('sfx_victory', 0.95, 0)) return;
    this.playSubPunch(115, 38, 0.36, 0.21, 0, 260, 'sfx');
    this.playGuitarNote(82.41, 'chord', 0.19, 0.0, 2400, 'sfx');
    this.playGuitarNote(123.47, 'chord', 0.17, 0.04, 2600, 'sfx');
    this.playGuitarNote(164.81, 'chord', 0.17, 0.08, 2800, 'sfx');
    this.playGuitarNote(207.65, 'chord', 0.15, 0.12, 3100, 'sfx');
  }

  /** Heavy fading bass drop + lone muted low guitar string */
  public defeat(): void {
    if (this.tryPlaySample('sfx_defeat', 0.95, 0)) return;
    this.playSubPunch(92, 26, 0.52, 0.23, 0, 240, 'sfx');
    this.playGuitarNote(82.41, 'bass', 0.19, 0.02, 720, 'sfx');
    this.playGuitarNote(61.74, 'bass', 0.17, 0.24, 520, 'sfx');
    this.playNoise(0.48, 520, 120, 0.095, 'lowpass', 0.9, 'brown', 0.05, 0.04, 'sfx');
  }
}

export const audioFx = new AudioFxController();
