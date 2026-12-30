import { SoundKind } from './blocks';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  public unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.createNoiseBuffer();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private createNoiseBuffer() {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 0.25;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  public playBreak(kind: SoundKind) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const jitter = 0.9 + Math.random() * 0.22;

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = kind === 'stone' ? 'bandpass' : 'lowpass';
      filter.frequency.setValueAtTime(
        (kind === 'stone' ? 1400 : kind === 'wood' ? 680 : kind === 'leaves' ? 2200 : 880) * jitter,
        now,
      );
      filter.Q.setValueAtTime(kind === 'stone' ? 2.2 : 1.0, now);

      const gain = this.ctx.createGain();
      const vol = kind === 'leaves' ? 0.14 : 0.22;
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (kind === 'stone' ? 0.14 : 0.16));

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.18);
    }

    // Crisp tonal body thump / clack
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = kind === 'stone' ? 'triangle' : kind === 'wood' ? 'square' : 'sine';
    const baseFreq =
      kind === 'stone' ? 240 : kind === 'wood' ? 195 : kind === 'grass' ? 135 : kind === 'leaves' ? 320 : 120;
    osc.frequency.setValueAtTime(baseFreq * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.42, now + 0.09);

    oscGain.gain.setValueAtTime(kind === 'wood' ? 0.06 : 0.11, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    osc.connect(oscGain);
    oscGain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playPlace(kind: SoundKind) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.14;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = kind === 'stone' ? 'triangle' : 'sine';
    const base =
      kind === 'stone' ? 310 : kind === 'wood' ? 240 : kind === 'grass' ? 170 : 150;
    osc.frequency.setValueAtTime(base * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.38 * jitter, now + 0.065);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(kind === 'stone' ? 1500 : 760, now);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.09, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.07);
    }
  }

  public playStep(kind: SoundKind) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running' || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const jitter = 0.85 + Math.random() * 0.3;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(
      (kind === 'stone' ? 920 : kind === 'wood' ? 520 : 410) * jitter,
      now,
    );
    filter.Q.setValueAtTime(1.1, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.065);
  }

  public playJump() {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(290, now + 0.09);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playDoor(open: boolean) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Warm wooden panel swing
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    if (open) {
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.14);
    } else {
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.12);
    }
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);

    // Crisp latch click
    const click = this.ctx.createOscillator();
    const clickGain = this.ctx.createGain();
    click.type = 'square';
    click.frequency.setValueAtTime(open ? 540 : 420, now);
    click.frequency.exponentialRampToValueAtTime(210, now + 0.035);
    clickGain.gain.setValueAtTime(0.06, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    click.connect(clickGain);
    clickGain.connect(this.ctx.destination);
    click.start(now);
    click.stop(now + 0.05);
  }

  public playWindow(open: boolean) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Bright metallic casement latch click
    const latch = this.ctx.createOscillator();
    const latchGain = this.ctx.createGain();
    latch.type = 'triangle';
    latch.frequency.setValueAtTime(open ? 1250 : 980, now);
    latch.frequency.exponentialRampToValueAtTime(open ? 680 : 520, now + 0.04);
    latchGain.gain.setValueAtTime(0.09, now);
    latchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    latch.connect(latchGain);
    latchGain.connect(this.ctx.destination);
    latch.start(now);
    latch.stop(now + 0.05);

    // Subtle glass pane swing shimmer / soft thud when closing
    const pane = this.ctx.createOscillator();
    const paneGain = this.ctx.createGain();
    pane.type = 'sine';
    if (open) {
      pane.frequency.setValueAtTime(620, now + 0.02);
      pane.frequency.exponentialRampToValueAtTime(980, now + 0.13);
    } else {
      pane.frequency.setValueAtTime(760, now + 0.01);
      pane.frequency.exponentialRampToValueAtTime(340, now + 0.11);
    }
    paneGain.gain.setValueAtTime(0.055, now + 0.02);
    paneGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    pane.connect(paneGain);
    paneGain.connect(this.ctx.destination);
    pane.start(now + 0.015);
    pane.stop(now + 0.15);
  }

  public playAnimalSound(kind: string, volume = 0.6) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const v = Math.max(0.02, Math.min(1, volume));
    const now = this.ctx.currentTime;

    if (kind === 'tiger' || kind === 'lion') {
      const isLion = kind === 'lion';
      const dur = isLion ? 0.95 : 0.72;
      const osc = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      const startF = isLion ? 105 : 135;
      osc.frequency.setValueAtTime(startF, now);
      osc.frequency.exponentialRampToValueAtTime(isLion ? 148 : 180, now + 0.14);
      osc.frequency.exponentialRampToValueAtTime(isLion ? 68 : 82, now + dur);

      lfo.type = 'triangle';
      lfo.frequency.setValueAtTime(isLion ? 22 : 28, now);
      lfoGain.gain.setValueAtTime(18, now);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(isLion ? 560 : 780, now);
      filter.frequency.exponentialRampToValueAtTime(220, now + dur);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.22 * v, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      lfo.start(now);
      osc.stop(now + dur + 0.02);
      lfo.stop(now + dur + 0.02);

      if (this.noiseBuffer) {
        const n = this.ctx.createBufferSource();
        n.buffer = this.noiseBuffer;
        n.loop = true;
        const nf = this.ctx.createBiquadFilter();
        nf.type = 'bandpass';
        nf.frequency.setValueAtTime(isLion ? 380 : 560, now);
        nf.Q.setValueAtTime(1.4, now);
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.001, now);
        ng.gain.linearRampToValueAtTime(0.14 * v, now + 0.1);
        ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
        n.connect(nf);
        nf.connect(ng);
        ng.connect(this.ctx.destination);
        n.start(now);
        n.stop(now + dur + 0.02);
      }
      return;
    }

    if (kind === 'elephant') {
      const dur = 0.85;
      const o1 = this.ctx.createOscillator();
      const o2 = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      o1.type = 'sawtooth';
      o2.type = 'triangle';
      o1.frequency.setValueAtTime(240, now);
      o1.frequency.exponentialRampToValueAtTime(590, now + 0.18);
      o1.frequency.exponentialRampToValueAtTime(420, now + dur);
      o2.frequency.setValueAtTime(480, now);
      o2.frequency.exponentialRampToValueAtTime(1120, now + 0.18);
      o2.frequency.exponentialRampToValueAtTime(760, now + dur);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(860, now);
      filter.Q.setValueAtTime(1.8, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18 * v, now + 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      o1.connect(filter);
      o2.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      o1.start(now);
      o2.start(now);
      o1.stop(now + dur + 0.02);
      o2.stop(now + dur + 0.02);
      return;
    }

    if (kind === 'snake' && this.noiseBuffer) {
      const dur = 0.65;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(3400, now);
      const peak = this.ctx.createBiquadFilter();
      peak.type = 'bandpass';
      peak.frequency.setValueAtTime(5200, now);
      peak.Q.setValueAtTime(1.8, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.16 * v, now + 0.06);
      gain.gain.setValueAtTime(0.13 * v, now + dur * 0.6);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(filter);
      filter.connect(peak);
      peak.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + dur + 0.02);
      return;
    }

    if (kind === 'bear') {
      const dur = 0.68;
      const osc = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(92, now);
      osc.frequency.exponentialRampToValueAtTime(62, now + dur);
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(19, now);
      lfoGain.gain.setValueAtTime(14, now);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(340, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.16 * v, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      lfo.start(now);
      osc.stop(now + dur + 0.02);
      lfo.stop(now + dur + 0.02);
    }
  }

  public playBirdChirp(volume = 0.35) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const v = Math.max(0.02, Math.min(0.8, volume));
    const now = this.ctx.currentTime;
    const base = 1900 + Math.random() * 900;
    for (let i = 0; i < 2; i++) {
      const t0 = now + i * 0.11;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base, t0);
      osc.frequency.exponentialRampToValueAtTime(base * 1.38, t0 + 0.045);
      osc.frequency.exponentialRampToValueAtTime(base * 0.96, t0 + 0.085);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.05 * v, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.09);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.095);
    }
  }

  public dispose() {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
