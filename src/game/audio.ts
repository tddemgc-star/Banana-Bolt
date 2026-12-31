export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  muted = false;
  private musicOn = false;
  private beat = 0;
  private acc = 0;
  private tempo = 104;

  unlock(): void {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    if (!this.ctx) {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.85;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.14;
      this.musicGain.connect(this.master);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    this.applyMute();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyMute();
  }

  private applyMute(): void {
    if (!this.master || !this.ctx) return;
    this.master.gain.setTargetAtTime(this.muted ? 0.0001 : 0.85, this.ctx.currentTime, 0.03);
  }

  startMusic(): void {
    this.unlock();
    this.musicOn = true;
    this.acc = 0;
    this.beat = 0;
  }

  stopMusic(): void {
    this.musicOn = false;
  }

  /** Drive the loop from the game clock so tempo follows the run. */
  tick(dt: number, energy: number): void {
    if (!this.musicOn || !this.ctx || this.muted) return;
    this.tempo = 96 + energy * 46;
    this.acc += dt;
    const step = 60 / this.tempo / 2;
    while (this.acc >= step) {
      this.acc -= step;
      this.pulse(this.beat);
      this.beat = (this.beat + 1) % 16;
    }
  }

  private pulse(beat: number): void {
    const scale = [0, 3, 5, 7, 10, 7, 5, 3];
    const root = 220;
    if (beat % 2 === 0) {
      const note = root * 2 ** (scale[(beat / 2) % scale.length] / 12);
      this.tone(note, 0.18, "triangle", 0.09, 0, undefined, this.musicGain);
    }
    if (beat % 4 === 0) {
      this.tone(98, 0.16, "sine", 0.12, 0, 70, this.musicGain);
    }
    if (beat % 2 === 1) {
      this.noise(0.04, 0.03, 2200, this.musicGain);
    }
  }

  jump(): void {
    this.tone(280, 0.09, "sine", 0.12, 0, 640);
    this.noise(0.1, 0.05, 1400);
  }

  slide(): void {
    this.noise(0.16, 0.07, 600);
    this.tone(160, 0.1, "triangle", 0.05, 0, 90);
  }

  land(): void {
    this.noise(0.08, 0.06, 400);
  }

  banana(combo: number): void {
    const f = 520 + Math.min(combo, 12) * 36;
    this.tone(f, 0.08, "sine", 0.16);
    this.tone(f * 1.5, 0.12, "triangle", 0.08, 0.05);
  }

  near(): void {
    this.tone(660, 0.07, "sine", 0.08);
    this.tone(880, 0.1, "triangle", 0.06, 0.04);
  }

  hit(): void {
    this.noise(0.28, 0.18, 280);
    this.tone(140, 0.32, "sine", 0.18, 0, 48);
  }

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType,
    gain: number,
    delay = 0,
    slide?: number,
    dest?: AudioNode | null,
  ): void {
    if (!this.ctx || !this.master || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freq), t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, gain), t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(dest ?? this.master);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  private noise(dur: number, gain: number, freq: number, dest?: AudioNode | null): void {
    if (!this.ctx || !this.master || this.muted) return;
    const t = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(Math.max(0.0001, gain), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(dest ?? this.master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }
}
