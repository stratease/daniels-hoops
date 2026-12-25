// Sample store. Work is spread over two inlined workers; if workers are unavailable it falls back to short main-thread slices.
import { SR, type Chs } from './dsp.ts';
import { renderKey } from './render.ts';

export type MakeWorker = () => Worker;
export class Bank {
  private bufs = new Map<string, AudioBuffer>();
  private queue: string[] = [];
  private known = new Set<string>();
  private waiting: { keys: string[]; done: () => void }[] = [];
  private crew: { w: Worker; job: string | null }[] = [];
  private make: MakeWorker | null; private slicing = false; busyMs = 0;
  constructor(make: MakeWorker | null) { this.make = make; }

  get(key: string): AudioBuffer | undefined { return this.bufs.get(key); }
  has(keys: string[]): boolean { return keys.every((k) => this.bufs.has(k)); }
  get pending(): number { return this.queue.length + this.crew.filter((c) => c.job).length; }
  put(key: string, chs: Chs) {
    const b = new AudioBuffer({ length: chs[0].length, numberOfChannels: chs.length, sampleRate: SR });
    chs.forEach((c, i) => b.copyToChannel(c as Float32Array<ArrayBuffer>, i)); this.bufs.set(key, b);
    if (this.waiting.length) this.waiting = this.waiting.filter((w) => { if (!this.has(w.keys)) return true; w.done(); return false; });
  }
  /** Queue samples; `front` jumps the line. Resolves when all of them exist. */
  load(keys: string[], front = false): Promise<void> {
    if (front) { const s = new Set(keys); this.queue = this.queue.filter((k) => !s.has(k)); }
    const fresh = keys.filter((k) => !this.bufs.has(k) && (front ? !this.crew.some((c) => c.job === k) : !this.known.has(k)));
    for (const k of fresh) this.known.add(k); this.queue = front ? [...fresh, ...this.queue] : [...this.queue, ...fresh]; this.pump();
    return this.has(keys) ? Promise.resolve() : new Promise((done) => this.waiting.push({ keys, done }));
  }
  loadNow(keys: string[]) { for (const k of keys) if (!this.bufs.has(k)) { this.known.add(k); this.put(k, renderKey(k)); } }

  private pump() {
    if (!this.queue.length) return;
    if (this.make && !this.crew.length) {
      try { for (let i = 0; i < 2; i++) this.hire(this.make); } catch { this.dropWorkers(); }
    }
    if (!this.make) { void this.slice(); return; }
    for (const c of this.crew) if (!c.job && this.queue.length) { c.job = this.queue.shift()!; c.w.postMessage(c.job); }
  }
  private hire(make: MakeWorker) {
    const c: { w: Worker; job: string | null } = { w: make(), job: null };
    c.w.onmessage = (e: MessageEvent<[string, Chs]>) => { c.job = null; this.put(e.data[0], e.data[1]); if (this.queue.length) this.pump(); else if (this.crew.every((x) => !x.job)) { for (const x of this.crew) x.w.terminate(); this.crew = []; } };
    c.w.onerror = (e) => { e.preventDefault?.(); this.dropWorkers(); this.pump(); };
    this.crew.push(c);
  }
  private dropWorkers() { for (const c of this.crew) { if (c.job) this.queue.unshift(c.job); c.w.terminate(); } this.crew = []; this.make = null; }
  private async slice() {
    if (this.slicing) return; this.slicing = true;
    while (this.queue.length) { const t = performance.now(); do { const k = this.queue.shift()!; if (!this.bufs.has(k)) this.put(k, renderKey(k)); } while (this.queue.length && performance.now() - t < 5); await new Promise((r) => setTimeout(r, 12)); }
    this.slicing = false;
  }
}
