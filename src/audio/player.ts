// Plays one composed song on the audio clock. Bar k always starts at t0 + k * bar length, so timing can not drift.
import type { Mixer } from './mixer.ts';
import type { Chord, Note, Song, Strip } from './score.ts';
import { instDef, instKey } from './render.ts';
import { zoneOf, type InstId } from './instruments.ts';

export class Player {
  readonly song: Song; readonly bar: number; readonly step: number; t0 = 0; stopAt = Infinity; notes = 0; missed = 0; late = 0;
  private mx: Mixer; private k = 0; private ni = 0; private strips = new Map<string, AudioNode>(); private nodes: AudioNode[] = []; private lfos: AudioScheduledSourceNode[] = [];
  private out: GainNode; private tone: BiquadFilterNode; private hype: GainNode; private pump: GainNode; private echo: DelayNode; private rnd = 0;
  onNote: ((n: Note, t: number, bar: number) => void) | null = null;

  constructor(mx: Mixer, song: Song, t0: number, fadeIn: number) {
    this.mx = mx; this.song = song; this.bar = 240 / song.bpm; this.step = this.bar / 16; this.t0 = t0;
    const c = mx.ctx, G = (v: number, to: AudioNode) => { const g = c.createGain(); g.gain.value = v; g.connect(to); this.nodes.push(g); return g; };
    this.out = G(fadeIn > 0 ? 0 : 1, mx.musicIn); if (fadeIn > 0) { this.out.gain.setValueAtTime(0, t0); this.out.gain.linearRampToValueAtTime(1, t0 + fadeIn); }
    this.tone = c.createBiquadFilter(); this.tone.type = 'highshelf'; this.tone.frequency.value = 4500; this.tone.gain.value = -2; this.tone.connect(this.out); this.nodes.push(this.tone);
    this.hype = G(0, this.tone); this.pump = G(1, this.tone);
    this.echo = c.createDelay(1.5); this.echo.delayTime.value = this.step * song.delay; const fb = G(0.34, this.echo), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2800; f.Q.value = -3; this.echo.connect(f); f.connect(fb); f.connect(G(0.8, this.tone)); this.nodes.push(this.echo, f);
    if (song.bed) { const b = mx.bank.get(instKey(song.bed, 0, 0)); if (b) { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.connect(this.strip(song.bed, false)); s.start(Math.max(0, t0)); this.lfos.push(s); } }
  }
  private strip(i: InstId, h: boolean): AudioNode {
    const id = h ? i + '+' : i; let n = this.strips.get(id); if (n) return n;
    const c = this.mx.ctx, s: Strip = this.song.strips[i] ?? { g: -6, grp: 'keys' }, g = c.createGain(), p = c.createStereoPanner(); g.gain.value = 10 ** (s.g / 20); p.pan.value = s.pan ?? 0;
    const lfo = (rate: number, depth: number, to: AudioParam) => { const o = c.createOscillator(), a = c.createGain(); o.frequency.value = rate; a.gain.value = depth; o.connect(a); a.connect(to); o.start(Math.max(0, this.t0)); this.lfos.push(o); this.nodes.push(a); };
    if (s.trem) lfo(this.song.bpm / 60, s.trem, p.pan);
    if (s.chorus) { const d = c.createDelay(0.05), w = c.createGain(); d.delayTime.value = 0.014; w.gain.value = s.chorus; lfo(0.7, 0.0022, d.delayTime); g.connect(d); d.connect(w); w.connect(p); this.nodes.push(d, w); }
    g.connect(p); p.connect(h ? this.hype : s.grp === 'bass' || s.grp === 'keys' ? this.pump : this.tone);
    if (s.rev && !h) { const r = c.createGain(); r.gain.value = s.rev; p.connect(r); r.connect(this.mx.musicRev); this.nodes.push(r); }
    if (s.dly && !h) { const r = c.createGain(); r.gain.value = s.dly; p.connect(r); r.connect(this.echo); this.nodes.push(r); }
    this.nodes.push(g, p); this.strips.set(id, g); return g;
  }
  index(k: number) { const n = this.song.bars.length, l = this.song.loopFrom; return k < n ? k : l + (k - n) % (n - l); }
  chordAt(t: number): Chord { return this.song.bars[this.index(Math.max(0, Math.floor((t - this.t0) / this.bar)))].c; }
  /** Next line of the rhythmic grid (div lines per bar) at or after t. */
  grid(t: number, div: number): number { const u = this.bar / div; return this.t0 + Math.ceil((t - this.t0) / u - 1e-6) * u; }
  /** Queue everything that starts before `until`. */
  schedule(now: number, until: number) {
    if (now > this.t0 + (this.k + 1) * this.bar + 0.05) { this.k = Math.floor((now - this.t0) / this.bar); this.ni = 0; }      // woke up after a stall: rejoin on the grid
    for (;;) {
      const start = this.t0 + this.k * this.bar; if (start - 0.02 > until || start >= this.stopAt) return;
      const idx = this.index(this.k), list = this.song.bars[idx].notes;
      for (; this.ni < list.length; this.ni++) {
        const n = list[this.ni], t = start + n.s * this.step + n.o; if (t > until) return;
        if (t < now - 0.03) { this.late++; continue; }
        if (t < this.stopAt) this.play(n, Math.max(t, now), idx);
      }
      this.k++; this.ni = 0;
    }
  }
  private play(n: Note, t: number, idx: number) {
    const d = instDef(n.i); let v = 0; if (!n.m && d.n && d.n > 1) { v = (this.rnd = (this.rnd * 5 + 3 + n.s) % 997 | 0) % d.n; }
    let key = instKey(n.i, n.m, v); if (v && !this.mx.bank.get(key)) key = instKey(n.i, n.m, 0);
    if (!this.mx.note(n.i, key, n.m, d.lo ? zoneOf(d, n.m) : 0, t, n.v, n.d * this.step, this.strip(n.i, !!n.h), n.to)) { this.missed++; return; }
    this.notes++; this.onNote?.(n, t, idx);
    if (n.i.startsWith('kick') && n.v > 0.6) { const p = this.pump.gain; p.setTargetAtTime(0.7, t, 0.004); p.setTargetAtTime(1, t + 0.055, 0.06); }   // bass and keys breathe with the kick
  }
  mute(i: string) { const n = this.strip(i as InstId, false) as GainNode; n.gain.value = 0; }
  setHype(x: number, t: number) { this.hype.gain.cancelScheduledValues(t); this.hype.gain.setTargetAtTime(x, t, 0.35); this.tone.gain.cancelScheduledValues(t); this.tone.gain.setTargetAtTime(-2 + 3 * x, t, 0.5); }
  fadeOut(t: number, len: number) { const g = this.out.gain; g.cancelScheduledValues(t); g.setTargetAtTime(0, t, len / 4); this.stopAt = Math.min(this.stopAt, t + len * 1.2); }
  level(v: number, t: number, tc: number) { const g = this.out.gain; g.cancelScheduledValues(t); g.setTargetAtTime(v, t, tc); }
  dispose() { for (const l of this.lfos) { try { l.stop(); } catch { /* already stopped */ } l.disconnect(); } for (const n of this.nodes) n.disconnect(); this.strips.clear(); }
}
