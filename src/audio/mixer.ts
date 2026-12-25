// Bus graph:  music tracks -> signature filter -> side-chain -> pause -> music volume \
//             near / big / crowd -> world (pause) -> sfx volume  ------------------------> glue -> limiter -> safety clip -> master volume
//             ui -----------------------------------> sfx volume  /
import { instDef, sfxDef } from './render.ts';
import type { Bank } from './bank.ts';
import { clamp, tanh } from './dsp.ts';

export const MAX_VOICES = 26;
interface Voice { id: string; src: AudioBufferSourceNode; g: GainNode; t0: number; end: number; prio: number }
export interface Fire { t?: number; x?: number; pan?: number; g?: number; rate?: number; lp?: number; at?: number; v?: number }
/** Moves a parameter smoothly from wherever it is now. */
export function glide(p: AudioParam, v: number, t: number, tc: number) { p.cancelScheduledValues(t); p.setTargetAtTime(v, t, tc); if (v === 0) p.setValueAtTime(0, t + tc * 8); }     // zero means silent, not nearly

/** Small feedback-delay reverb (Householder matrix). A fifth of the CPU cost of a convolver of the same length.
 *  Web Audio low-pass Q is in dB: it must stay under -3 or the loop gain exceeds one and the tail rings. */
function space(ctx: BaseAudioContext, lines: number[], t60: number, damp: number, taps: [number, number, number][], out: AudioNode): GainNode {
  const input = ctx.createGain(), sum = ctx.createGain(), merge = ctx.createChannelMerger(2), low = ctx.createBiquadFilter(); low.type = 'highpass'; low.frequency.value = 170; low.connect(out); merge.connect(low);
  input.channelCount = 1; input.channelCountMode = 'explicit'; sum.gain.value = -2 / lines.length;
  lines.forEach((sec, i) => {
    const d = ctx.createDelay(0.2), f = ctx.createBiquadFilter(), g = ctx.createGain(); d.delayTime.value = sec; f.type = 'lowpass'; f.frequency.value = damp; f.Q.value = -5; g.gain.value = 10 ** (-3 * sec / t60);
    input.connect(d); d.connect(f); f.connect(g); g.connect(d); g.connect(sum); sum.connect(d); const o = ctx.createGain(); o.gain.value = (i & 2 ? -1 : 1) * 1.5 / Math.sqrt(lines.length); g.connect(o); o.connect(merge, 0, i % 2);
  });
  for (const [sec, amp, side] of taps) { const d = ctx.createDelay(0.3), g = ctx.createGain(); d.delayTime.value = sec; g.gain.value = amp; input.connect(d); d.connect(g); g.connect(merge, 0, side); }
  return input;
}

export class Mixer {
  ctx: BaseAudioContext; bank: Bank; now: () => number;
  near: GainNode; big: GainNode; crowd: GainNode; ui: GainNode; world: GainNode; sfxVol: GainNode;
  musicIn: GainNode; sigFilter: BiquadFilterNode; sigGain: GainNode; side: GainNode; pauseLp: BiquadFilterNode; pauseGain: GainNode; musicVol: GainNode;
  master: GainNode; out: GainNode; musicRev: GainNode; courtSend: GainNode; crowdSend: GainNode;
  voices: Voice[] = []; stolen = 0; dropped = 0; peakVoices = 0; private last = new Map<string, number>();

  constructor(ctx: BaseAudioContext, bank: Bank, now: () => number) {
    this.ctx = ctx; this.bank = bank; this.now = now;
    const G = (v: number, to?: AudioNode) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    const lp = (f: number, to: AudioNode) => { const b = ctx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = f; b.Q.value = -3; b.connect(to); return b; };
    const comp = (thr: number, ratio: number, att: number, rel: number, knee: number, to: AudioNode) => { const c = ctx.createDynamicsCompressor(); c.threshold.value = thr; c.ratio.value = ratio; c.attack.value = att; c.release.value = rel; c.knee.value = knee; c.connect(to); return c; };
    this.out = G(1, ctx.destination);
    // The curve is a straight line up to 0.8 and bends to 0.985: only stray peaks past the limiter are touched.
    const clip = ctx.createWaveShaper(), N = 2049, curve = new Float32Array(N); for (let i = 0; i < N; i++) { const x = (i / (N - 1) * 2 - 1) * 2, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.8 ? a : 0.8 + 0.185 * tanh((a - 0.8) / 0.185)); }
    clip.curve = curve; const half = G(0.5, clip); clip.connect(this.out);
    const lim = comp(-2, 20, 0.001, 0.09, 0, G(0.94, half)), glue = comp(-12, 1.8, 0.02, 0.2, 8, G(0.69, lim));   // the two gains undo the compressors' automatic make-up
    this.master = G(1, glue);
    this.sfxVol = G(1, this.master); this.world = G(1, this.sfxVol); this.near = G(1, this.world); this.big = G(1, this.world); this.crowd = G(1, this.world); this.ui = G(1, this.sfxVol);
    const court = space(ctx, [0.0311, 0.0437, 0.0523, 0.0673], 0.6, 3800, [[0.029, 0.5, 0], [0.041, 0.42, 1], [0.074, 0.3, 1], [0.093, 0.26, 0]], this.world);     // fence, wall and house-front echoes
    this.courtSend = G(0.12, court); this.near.connect(this.courtSend); const bigSend = G(2, this.courtSend); this.big.connect(bigSend); this.crowdSend = G(1.4, this.courtSend); this.crowd.connect(this.crowdSend);
    this.musicVol = G(1, this.master); this.pauseGain = G(1, this.musicVol); this.pauseLp = lp(20000, this.pauseGain); this.side = G(1, this.pauseLp); this.sigGain = G(1, this.side); this.sigFilter = lp(20000, this.sigGain); this.musicIn = G(0.68, this.sigFilter);         // music sits under the game by design
    this.musicRev = space(ctx, [0.0233, 0.0297, 0.0371, 0.0419, 0.0487, 0.0557, 0.0613, 0.0719], 1.35, 4600, [[0.011, 0.35, 0], [0.017, 0.3, 1]], this.musicIn);
  }
  /** Plays an effect. Returns the start time, or -1 if it was skipped. */
  fire(id: string, o: Fire = {}): number {
    const d = sfxDef(id), t = (o.t ?? this.now()) + (o.at ?? 0); if (!d) return -1;
    let v = o.v ?? Math.floor(Math.random() * d.n); if (o.v === undefined && d.n > 1 && v === this.last.get(id)) v = (v + 1) % d.n;
    let b: AudioBuffer | undefined; for (let k = 0; k < d.n && !b; k++) { b = this.bank.get(`s/${id}/${(v + k) % d.n}`); if (b) v = (v + k) % d.n; } if (!b) return -1;
    this.last.set(id, v);
    let w = 0; for (const x of this.voices) if (x.end > t) this.voices[w++] = x; this.voices.length = w;
    let same = 0, oldest: Voice | null = null;
    for (const x of this.voices) if (x.id === id) { if (Math.abs(t - x.t0) < 0.012) return -1; same++; if (!oldest || x.t0 < oldest.t0) oldest = x; }
    if (d.max && same >= d.max && oldest) this.kill(oldest, t);
    if (this.voices.length >= MAX_VOICES) { let low: Voice | null = null; for (const x of this.voices) if (!low || x.prio < low.prio || (x.prio === low.prio && x.t0 < low.t0)) low = x; if (low && low.prio <= d.prio) this.kill(low, t); else { this.dropped++; return -1; } }
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain(), p = this.ctx.createStereoPanner(), rate = (o.rate ?? 1) * (d.bus === 'ui' ? 1 : 0.96 + Math.random() * 0.08);
    src.buffer = b; src.playbackRate.value = rate; g.gain.value = (o.g ?? 1) * (d.bus === 'ui' ? 1 : 0.87 + Math.random() * 0.26); p.pan.value = o.pan ?? (o.x === undefined ? 0 : clamp(o.x / 12, -1, 1) * 0.62);
    if (o.lp) { const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; f.Q.value = -3; src.connect(f); f.connect(g); } else src.connect(g);
    g.connect(p); p.connect(d.bus === 'big' ? this.big : d.bus === 'crowd' ? this.crowd : d.bus === 'ui' ? this.ui : this.near);
    src.start(t); this.voices.push({ id, src, g, t0: t, end: t + b.duration / rate, prio: d.prio }); if (this.voices.length > this.peakVoices) this.peakVoices = this.voices.length;
    return t;
  }
  private kill(v: Voice, t: number) { this.stolen++; v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, 0.006); v.src.stop(t + 0.045); const i = this.voices.indexOf(v); if (i >= 0) this.voices.splice(i, 1); }
  stop(id: string, t: number, tc = 0.02) { for (const v of this.voices) if (v.id === id && v.end > t) { v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, tc); v.src.stop(t + tc * 7); v.end = t + tc * 7; } }
  /** Music leans back so a hit can land. depth 0..1 */
  duck(depth: number, hold: number, t: number) { const p = this.side.gain; p.cancelScheduledValues(t); p.setTargetAtTime(1 - depth, t, 0.012); p.setTargetAtTime(1, t + 0.05 + hold, 0.22); }
  /** One pitched or drum sample from an instrument. */
  note(i: string, key: string, m: number, zone: number, t: number, v: number, d: number, to: AudioNode, slideTo?: number): boolean {
    const b = this.bank.get(key); if (!b) return false; const def = instDef(i), src = this.ctx.createBufferSource(), g = this.ctx.createGain(), amp = v ** 1.35;
    src.buffer = b; const r0 = m ? 2 ** ((m - zone) / 12) : 1; src.playbackRate.value = r0; g.gain.value = amp; src.connect(g); g.connect(to); src.start(t);
    if (slideTo !== undefined) { const a = t + d * 0.45; src.playbackRate.setValueAtTime(r0, a); src.playbackRate.exponentialRampToValueAtTime(r0 * 2 ** ((slideTo - m) / 12), a + Math.min(0.12, d * 0.3)); }
    if (def.lo && d < b.duration / Math.max(r0, 0.5)) { const rel = def.rel ?? 0.08; g.gain.setValueAtTime(amp, t + d); g.gain.setTargetAtTime(0, t + d, rel); src.stop(t + d + rel * 7); }
    return true;
  }
}
