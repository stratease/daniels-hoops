/** Seeded generator (mulberry32). The only source of chance in the simulation. */
export class Rng {
  private a: number;
  constructor(seed: number) { this.a = (Math.imul(seed | 0, 0x9e3779b1) ^ 0x5bd1e995) >>> 0; for (let i = 0; i < 4; i++) this.next(); }
  next(): number {
    this.a = (this.a + 0x6d2b79f5) | 0;
    let t = Math.imul(this.a ^ (this.a >>> 15), 1 | this.a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number) { return a + (b - a) * this.next(); }
  chance(p: number) { return this.next() < p; }
  sign(): 1 | -1 { return this.next() < 0.5 ? -1 : 1; }
  /** Roughly normal, sigma 1. */
  gauss() { return (this.next() + this.next() + this.next() + this.next() - 2) * 1.73; }
  pick<T>(a: readonly T[]): T { return a[Math.min(a.length - 1, Math.floor(this.next() * a.length))]; }
}
