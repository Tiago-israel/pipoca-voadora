/**
 * Efeitos sonoros sintetizados com Web Audio API — nenhum arquivo de áudio.
 * O contexto só é criado depois da primeira interação do usuário.
 */
export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private muted = false;

  get isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  /** Deve ser chamado a partir de um gesto do usuário (pointerdown/keydown). */
  unlock(): void {
    if (this.ctx === null) {
      try {
        const Ctor = AudioContext;
        this.ctx = new Ctor();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.9;
        this.master.connect(this.ctx.destination);
      } catch {
        this.ctx = null;
        this.master = null;
        return;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private tone(
    type: OscillatorType,
    freqFrom: number,
    freqTo: number,
    startAt: number,
    duration: number,
    peak: number,
  ): void {
    if (this.ctx === null || this.master === null || this.muted) return;
    const t0 = this.ctx.currentTime + startAt;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t0);
    if (freqTo !== freqFrom) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(freqTo, 1), t0 + duration);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(peak, t0 + Math.min(0.015, duration * 0.3));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  private noise(
    startAt: number,
    duration: number,
    peak: number,
    filterFrom: number,
    filterTo: number,
    q = 1,
  ): void {
    if (this.ctx === null || this.master === null || this.muted) return;
    const t0 = this.ctx.currentTime + startAt;
    const frames = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, frames, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(filterFrom, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(filterTo, 1), t0 + duration);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(peak, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(t0);
    source.stop(t0 + duration + 0.02);
  }

  /** Bater asas: quemada curta de ar. */
  flap(): void {
    this.noise(0, 0.14, 0.22, 500, 1900, 0.8);
  }

  /** Ponto: dois tons ascendentes. */
  score(): void {
    this.tone('sine', 880, 880, 0, 0.09, 0.18);
    this.tone('sine', 1318.5, 1318.5, 0.08, 0.14, 0.18);
  }

  /** Batida: tom grave + ruído. */
  crash(): void {
    this.tone('triangle', 190, 55, 0, 0.28, 0.35);
    this.noise(0, 0.22, 0.3, 900, 200, 0.7);
  }

  /** Novo recorde: arpejo alegre. */
  record(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      this.tone('triangle', freq, freq, i * 0.09, 0.16, 0.2);
    });
  }
}