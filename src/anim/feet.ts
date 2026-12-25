// Feet. A planted foot is pinned to a WORLD position (its ball joint), so it cannot slide; the body moves over it.
//  gait  : phase advances with distance travelled; swing feet fly to where the body will need them
//  plant : feet stay down and take quick corrective steps when the pose or the turn asks for another footprint
//  air   : poses come from the clip's leg angles, ground poses fade back in for the landing
import { clamp, damp, frac, len2, lerp, smooth, wrapPi } from './math';

export interface FootStyle { cadence: number; lift: number; strike: number; width: number; toeOut: number; stride: number }
const DOWN = 0, SWING = 1, STEP = 2, FREE = 3;
/** Heel-up angle that the push-off reaches. */
const D2 = () => new Float64Array(2);

export class Feet {
  // char-space result per foot (0 = left, 1 = right): ball of the foot, height above rest, yaw, pitch (+ heel up)
  x = D2(); y = D2(); z = D2(); yaw = D2(); pitch = D2();
  /** How strictly leg length limits the hips for this foot. */
  reach = D2(); state = new Uint8Array(2);
  /** 0 = feet on the ground, 1 = leg angles from the clip. */
  air = 0;
  phase = 0; duty = 0.6; freq = 1; run = 0; sprint = 0; gait = 0; froude = 0; moving = false;
  // targets for plant mode, char space, written by the animator before update()
  tx = D2(); tz = D2(); ty = D2(); tyaw = D2(); tpitch = D2();
  // world pins
  wx = D2(); wz = D2(); wy = D2(); wyaw = D2(); wpitch = D2();
  private sx = D2(); private sz = D2(); private sy = D2(); private syaw = D2(); private sp = D2(); private s0 = D2(); private st = D2(); private sd = D2();
  private airT = 0; private wasAir = false; private rest = 0;
  /** ballZ: how far the ball of the foot sits in front of the hip joint when standing straight. */
  constructor(private leg: number, private ballZ: number, private style: FootStyle) {}

  reset(px: number, pz: number, yaw: number): void {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (let i = 0; i < 2; i++) {
      this.wx[i] = px + this.tx[i] * c + this.tz[i] * s; this.wz[i] = pz - this.tx[i] * s + this.tz[i] * c; this.wy[i] = 0;
      this.wyaw[i] = yaw + this.tyaw[i]; this.wpitch[i] = 0; this.state[i] = DOWN; this.st[i] = 0;
    }
    this.air = 0; this.airT = 0; this.wasAir = false; this.moving = false; this.gait = 0;
  }
  private begin(i: number, st: number, px: number, pz: number, s0 = 0): void {
    this.state[i] = st; this.sx[i] = this.wx[i] - px; this.sz[i] = this.wz[i] - pz; this.sy[i] = this.wy[i]; this.syaw[i] = this.wyaw[i]; this.sp[i] = this.wpitch[i]; this.s0[i] = s0; this.st[i] = 0;
  }

  /** Hop into a two-foot plant: the feet land almost together, one a beat after the other, where the body is about to stop. */
  jumpStop(px: number, pz: number): void {
    const near = this.wy[0] > this.wy[1] ? 0 : 1; for (let i = 0; i < 2; i++) { this.begin(i, STEP, px, pz); this.sd[i] = i === near ? 0.085 : 0.11; } this.hop = 0.14; this.moving = false;
  }
  private hop = 0;

  /**
   * vx,vz: smoothed world velocity. dist: metres really travelled this frame. face: extra hip yaw. allowGait: clip lets the legs run.
   * shuffle 0..1: short, wide defensive steps. ttg: seconds until touch-down while falling (large otherwise).
   */
  update(dt: number, px: number, py: number, pz: number, yaw: number, vx: number, vz: number, dist: number, airborne: boolean, ttg: number, face: number, allowGait: boolean, shuffle: number, width: number): void {
    const L = this.leg, S = this.style, v = len2(vx, vz), root = Math.sqrt(9.81 * L), fr = v / root;
    this.froude = fr; const cy = Math.cos(yaw), sy = Math.sin(yaw), fy = yaw + face, cf = Math.cos(fy), sf = Math.sin(fy);
    const k = damp(0.06, dt);
    this.run += (smooth(0.5, 1.15, fr) - this.run) * k; this.sprint += (smooth(1.5, 2.4, fr) - this.sprint) * k;
    if (airborne) {
      if (!this.wasAir) { this.wasAir = true; this.airT = 0; }
      this.airT += dt; this.moving = false; this.gait += (0 - this.gait) * damp(0.04, dt);
      const land = ttg < 0.17; this.air += ((land ? 0 : 1) - this.air) * damp(land ? 0.035 : 0.045, dt);
      const q = damp(0.05, dt), hang = py > 0.1 * L || land;
      for (let i = 0; i < 2; i++) {
        // toes stay on the ground through the first centimetres of the jump, then the foot travels with the body
        this.state[i] = FREE; const dx = this.wx[i] - px, dz = this.wz[i] - pz; let x = dx * cy - dz * sy, z = dx * sy + dz * cy, y = hang ? this.wy[i] : -py;
        if (hang) { const lead = land ? clamp(ttg, 0, 0.1) : 0; x += (this.tx[i] + (vx * cy - vz * sy) * lead - x) * q; z += (this.tz[i] + (vx * sy + vz * cy) * lead - z) * q; y = land ? y - y * q : Math.max(-py, y + ((this.airT < 0.075 ? -0.2 * L : -0.04 * L) - y) * damp(this.airT < 0.075 ? 0.014 : 0.05, dt)); }
        if (land) y = Math.max(y, -py);
        this.wyaw[i] += wrapPi(yaw + this.tyaw[i] - this.wyaw[i]) * q; this.wpitch[i] += ((land ? 0.5 : 0.9) - this.wpitch[i]) * damp(0.03, dt);
        this.x[i] = x; this.y[i] = y; this.z[i] = z; this.wx[i] = px + x * cy + z * sy; this.wz[i] = pz - x * sy + z * cy; this.wy[i] = y;
        this.yaw[i] = wrapPi(this.wyaw[i] - yaw); this.pitch[i] = this.wpitch[i]; this.reach[i] = 0;
      }
      return;
    }
    if (this.wasAir) {                                   // touch-down: pin both feet where they are
      this.wasAir = false; this.rest = 0;
      for (let i = 0; i < 2; i++) { this.state[i] = DOWN; this.wy[i] = Math.max(0, this.wy[i]); if (this.wy[i] > 0.05 * L) this.begin(i, STEP, px, pz); else this.wy[i] = 0; }
    }
    this.air += (0 - this.air) * damp(0.025, dt); if (this.air < 1e-3) this.air = 0;

    // cadence from the Froude number (short legs step faster), duty from how far a leg can reach
    const small = smooth(0.7, 0.3, L);
    const freq = Math.min(4.3, (0.17 + 0.27 * Math.sqrt(fr)) * Math.sqrt(9.81 / L) * S.cadence) / S.stride;
    // a defensive slide never crosses the feet: a stance may only travel as far as the feet are apart
    const slide = Math.min(1.7 * width, 0.62 * L), fSlide = Math.min(4.4, Math.max(freq, (0.46 * v) / slide));
    this.freq += (lerp(freq, fSlide, shuffle) - this.freq) * damp(0.03, dt);
    const exc = lerp(lerp(0.8, 1.12, this.run) * L * (1 - 0.1 * small), slide, shuffle);
    const duty = Math.min(lerp(lerp(0.64, 0.37, this.run) - 0.06 * this.sprint, 0.5, shuffle), (exc * this.freq) / Math.max(v, 0.05));
    this.duty += (clamp(duty, 0.16, 0.7) - this.duty) * damp(0.03, dt);
    const on = this.moving ? 0.1 : 0.17, want = allowGait && fr > on; let d = this.duty;
    if (want && !this.moving) {
      // the trailing foot (or the one on the side we are heading to) goes first
      const ux = vx / v, uz = vz / v, a = (this.wx[0] - px) * ux + (this.wz[0] - pz) * uz, b = (this.wx[1] - px) * ux + (this.wz[1] - pz) * uz, side = ux * cy - uz * sy;
      let first = a < b ? 0 : 1; if (Math.abs(a - b) < 0.12 * L) first = side > 0.35 ? 0 : side < -0.35 ? 1 : first;
      if (this.state[0] !== DOWN && this.state[1] === DOWN) first = 0; else if (this.state[1] !== DOWN && this.state[0] === DOWN) first = 1;
      this.duty = d = Math.max(this.duty, 0.6); this.phase = frac(d + 0.02 + (first ? 0.5 : 0));
    }
    this.moving = want; this.gait += ((want ? 1 : 0) - this.gait) * damp(want ? 0.05 : 0.07, dt);

    if (want) {
      this.phase = frac(this.phase + (dist > 0 ? Math.min((dist * this.freq) / Math.max(v, 0.08 * root), 0.2) : 0));
      const Tst = d / this.freq, Tsw = (1 - d) / this.freq, r = this.run, pushUp = lerp(0.62, 0.95, r), strike = lerp(0.3, 0.1, r) * S.strike * (1 - shuffle);
      const vf = vx * sy + vz * cy, back = vf < -0.3 * v ? 1 : 0;
      for (let i = 0; i < 2; i++) {
        const p = frac(this.phase + (i ? 0.5 : 0)), sg = i ? -1 : 1;
        // where the foot should touch down relative to the body then
        const ahead = lerp(0.46, 0.36, r) * Tst, bz = this.ballZ * 0.7, bx0 = sg * width * cf + bz * sf, bz0 = -sg * width * sf + bz * cf, lx = vx * ahead + bx0, lz = vz * ahead + bz0;
        if (p < d) {
          const u = p / d;
          if (this.state[i] === SWING) { this.state[i] = DOWN; this.wy[i] = 0; }
          if (this.state[i] === DOWN) {
            const ox = this.wx[i] - px - (vx * (0.4 - u) * Tst + bx0), oz = this.wz[i] - pz - (vz * (0.4 - u) * Tst + bz0);
            if (ox * ox + oz * oz > (0.55 * L) ** 2 || (this.wx[i] - px) ** 2 + (this.wz[i] - pz) ** 2 > (0.72 * L) ** 2) { this.begin(i, STEP, px, pz); this.sd[i] = 0.13; }
            else {
              const heel = back ? 0 : -strike * (1 - smooth(0, 0.22, u)), toe = pushUp * smooth(0.5, 1.05, u) * (back ? 0.4 : 1);
              this.wpitch[i] += (heel + toe - this.wpitch[i]) * damp(0.012, dt);
              const dy = wrapPi(fy + sg * S.toeOut - this.wyaw[i]); if (Math.abs(dy) > 0.6) this.wyaw[i] += (dy - Math.sign(dy) * 0.6) * damp(0.03, dt);
              this.reach[i] = 1; continue;
            }
          }
          if (this.state[i] !== STEP) { this.begin(i, STEP, px, pz); this.sd[i] = 0.13; }
          this.step(i, dt, px, pz, lx - vx * (ahead - (0.4 - u) * Tst), lz - vz * (ahead - (0.4 - u) * Tst), fy + sg * S.toeOut, 0.1 * L);
          continue;
        }
        const s1 = (p - d) / (1 - d);
        if (this.state[i] !== SWING) this.begin(i, SWING, px, pz, Math.min(s1, 0.7));
        const a = this.s0[i], s = clamp((s1 - a) / (1 - a), 0, 1), T = Tsw * (1 - a), s2 = s * s, s3 = s2 * s;
        // Hermite in body space: leaves with the ground, reaches ahead, pulls back before contact
        const m0 = -T * 0.75, m1 = -T * lerp(0.35, 0.55, r), h0 = 2 * s3 - 3 * s2 + 1, h1 = s3 - 2 * s2 + s, h2 = 3 * s2 - 2 * s3, h3 = s3 - s2;
        let x = this.sx[i] * h0 + vx * m0 * h1 + lx * h2 + vx * m1 * h3, z = this.sz[i] * h0 + vz * m0 * h1 + lz * h2 + vz * m1 * h3;
        // step around the other leg rather than through it
        const out = Math.sin(Math.PI * s) * 0.035 * L * (1 - r * 0.5) * sg; x += out * cf; z -= out * sf;
        const A = (lerp(0.085, 0.33, r) + 0.14 * this.sprint) * S.lift * L * lerp(1, 0.55, smooth(2, 4.2, this.freq)) * lerp(1, 0.3, shuffle) * (back ? 0.45 : 1);
        this.wx[i] = px + x; this.wz[i] = pz + z; this.wy[i] = A * 5.93 * s * Math.pow(1 - s, 1.7) + this.sy[i] * (1 - s) ** 3;
        const hf = smooth(2.6, 4.2, this.freq), pk = back ? 0.35 : (lerp(0.75, 1.35, r) + 0.2 * this.sprint) * lerp(1, 0.72, hf);
        const mid = lerp(this.sp[i], pk * lerp(1, 0.4, shuffle), smooth(0, lerp(0.3, 0.42, hf), s)); this.wpitch[i] = lerp(mid, back ? 0.45 : -strike, smooth(0.28, 0.9, s));
        this.wyaw[i] = this.syaw[i] + wrapPi(fy + sg * S.toeOut - this.syaw[i]) * smooth(0.1, 0.8, s);
        this.reach[i] = smooth(0.55, 1, s);
      }
    } else {
      this.rest += dt; this.hop -= dt; let busy = this.state[0] === STEP || this.state[1] === STEP;
      let worst = -1, we = 0;
      for (let i = 0; i < 2; i++) {
        const gx = px + this.tx[i] * cy + this.tz[i] * sy, gz = pz - this.tx[i] * sy + this.tz[i] * cy, gyaw = yaw + this.tyaw[i];
        if (this.ty[i] > 0.004 * L) {                   // the clip carries this foot
          if (this.state[i] !== FREE) { this.begin(i, FREE, px, pz); this.sx[i] = this.wx[i] - gx; this.sz[i] = this.wz[i] - gz; this.sy[i] = this.wy[i] - this.ty[i]; this.syaw[i] = wrapPi(this.wyaw[i] - gyaw); this.sp[i] = this.wpitch[i] - this.tpitch[i]; }
          const e = 1 - damp(0.045, dt); this.sx[i] *= e; this.sz[i] *= e; this.sy[i] *= e; this.syaw[i] *= e; this.sp[i] *= e;
          this.wx[i] = gx + this.sx[i]; this.wz[i] = gz + this.sz[i]; this.wy[i] = Math.max(0, this.ty[i] + this.sy[i]); this.wyaw[i] = gyaw + this.syaw[i]; this.wpitch[i] = this.tpitch[i] + this.sp[i]; this.reach[i] = 0; continue;
        }
        if (this.state[i] === FREE) { if (this.wy[i] < 0.03 * L) { this.state[i] = DOWN; this.wy[i] = 0; } else { this.begin(i, STEP, px, pz); this.sd[i] = 0.1; } }
        if (this.state[i] === SWING) { this.begin(i, STEP, px, pz); this.sd[i] = 0.16; busy = true; }
        if (this.state[i] === STEP) {
          const lead = this.hop > 0 ? 0.085 : 0.06; this.step(i, dt, px, pz, gx - px + vx * lead, gz - pz + vz * lead, gyaw, 0.075 * L); continue;
        }
        // (hypot here: two feet equally far off are a tie, and rounding decides which one steps)
        const ex = this.wx[i] - gx, ez = this.wz[i] - gz, ey = Math.abs(wrapPi(gyaw - this.wyaw[i])), e = Math.hypot(ex, ez) / L + Math.max(0, ey - 0.25) * 0.35;
        const lim = this.rest > 0.45 ? 0.07 : 0.13; if (e > lim && e > we) { we = e; worst = i; }
        this.wpitch[i] += (this.tpitch[i] - this.wpitch[i]) * damp(0.03, dt); this.reach[i] = 1;
        if (this.tpitch[i] > 0.25) this.wyaw[i] += wrapPi(gyaw - this.wyaw[i]) * damp(0.05, dt);   // pivots on the ball
      }
      if (worst >= 0 && (!busy || we > 0.45)) { this.begin(worst, STEP, px, pz); this.sd[worst] = (we > 0.35 ? 0.15 : 0.2) * Math.sqrt(L / 0.82) + 0.02; this.rest = 0; }
    }
    for (let i = 0; i < 2; i++) this.toChar(i, px, pz, yaw, cy, sy);
  }
  private step(i: number, dt: number, px: number, pz: number, tx: number, tz: number, tyaw: number, lift: number): void {
    const T = this.sd[i] || 0.18; this.st[i] = Math.min(1, this.st[i] + dt / T); const s = this.st[i], e = s * s * s * (s * (6 * s - 15) + 10);
    this.wx[i] = px + lerp(this.sx[i], tx, e); this.wz[i] = pz + lerp(this.sz[i], tz, e);
    this.wy[i] = this.sy[i] * (1 - e) + lift * this.style.lift * 4 * s * (1 - s); this.wyaw[i] = this.syaw[i] + wrapPi(tyaw - this.syaw[i]) * e;
    this.wpitch[i] = this.sp[i] * (1 - e) + 0.35 * Math.sin(Math.PI * Math.min(1, s * 1.15)) * (s < 0.87 ? 1 : 0); this.reach[i] = smooth(0.6, 1, s);
    if (s >= 1) { this.state[i] = DOWN; this.wy[i] = 0; this.sd[i] = 0; }
  }
  private toChar(i: number, px: number, pz: number, yaw: number, cy: number, sy: number): void {
    const dx = this.wx[i] - px, dz = this.wz[i] - pz; this.x[i] = dx * cy - dz * sy; this.z[i] = dx * sy + dz * cy; this.y[i] = this.wy[i];
    this.yaw[i] = wrapPi(this.wyaw[i] - yaw); this.pitch[i] = this.wpitch[i];
  }
}
