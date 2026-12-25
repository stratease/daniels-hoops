// Incremental Delaunay (Bowyer-Watson with a visibility walk). Input points should arrive in a roughly coherent order.
export function delaunay(xs: ArrayLike<number>, ys: ArrayLike<number>): number[] {
  const n = xs.length, X = new Float64Array(n + 3), Y = new Float64Array(n + 3);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < n; i++) { X[i] = xs[i]; Y[i] = ys[i]; x0 = Math.min(x0, xs[i]); x1 = Math.max(x1, xs[i]); y0 = Math.min(y0, ys[i]); y1 = Math.max(y1, ys[i]); }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, D = Math.max(x1 - x0, y1 - y0) * 40;
  X[n] = cx - D; Y[n] = cy - D; X[n + 1] = cx + D; Y[n + 1] = cy - D; X[n + 2] = cx; Y[n + 2] = cy + D;
  // triangle t: vertices V[3t..], neighbour across the edge opposite vertex k in A[3t+k]
  const cap = 2 * n + 8, V = new Int32Array(cap * 3), A = new Int32Array(cap * 3).fill(-1), dead = new Uint8Array(cap), seen = new Int32Array(cap).fill(-1), hit = new Uint8Array(cap), first = new Int32Array(n + 3), free: number[] = [];
  V[0] = n; V[1] = n + 1; V[2] = n + 2; let count = 1, last = 0; const cav: number[] = [], edges: number[] = [], made: number[] = [];
  const inCircle = (t: number, px: number, py: number) => {
    const a = V[3 * t], b = V[3 * t + 1], c = V[3 * t + 2], ax = X[a] - px, ay = Y[a] - py, bx = X[b] - px, by = Y[b] - py, qx = X[c] - px, qy = Y[c] - py;
    return (ax * ax + ay * ay) * (bx * qy - qx * by) - (bx * bx + by * by) * (ax * qy - qx * ay) + (qx * qx + qy * qy) * (ax * by - bx * ay) > 0;
  };
  for (let i = 0; i < n; i++) {
    const px = X[i], py = Y[i]; let t = last;
    for (let guard = 0; guard < 5000; guard++) { let next = -1;
      for (let k = 0; k < 3; k++) { const a = V[3 * t + (k === 2 ? 0 : k + 1)], b = V[3 * t + (k === 0 ? 2 : k - 1)]; if ((X[b] - X[a]) * (py - Y[a]) - (Y[b] - Y[a]) * (px - X[a]) < 0 && A[3 * t + k] >= 0) { next = A[3 * t + k]; break; } }
      if (next < 0) break; t = next; }
    cav.length = edges.length = made.length = 0; cav.push(t); seen[t] = i; hit[t] = 1;
    for (let q = 0; q < cav.length; q++) { const u = cav[q];
      for (let k = 0; k < 3; k++) { const o = A[3 * u + k]; let inside = false;
        if (o >= 0) { if (seen[o] !== i) { seen[o] = i; inside = inCircle(o, px, py); hit[o] = inside ? 1 : 0; if (inside) cav.push(o); } else inside = hit[o] === 1; }
        if (!inside) edges.push(V[3 * u + (k === 2 ? 0 : k + 1)], V[3 * u + (k === 0 ? 2 : k - 1)], o); } }
    for (const u of cav) { dead[u] = 1; free.push(u); }
    for (let e = 0; e < edges.length; e += 3) { const a = edges[e], b = edges[e + 1], o = edges[e + 2], u = free.length ? free.pop()! : count++;
      dead[u] = 0; seen[u] = -1; V[3 * u] = i; V[3 * u + 1] = a; V[3 * u + 2] = b; A[3 * u] = o; first[a] = u; made.push(u);
      if (o >= 0) for (let k = 0; k < 3; k++) if (V[3 * o + (k === 2 ? 0 : k + 1)] === b && V[3 * o + (k === 0 ? 2 : k - 1)] === a) A[3 * o + k] = u; }
    for (const u of made) { const w = first[V[3 * u + 2]]; A[3 * u + 1] = w; A[3 * w + 2] = u; }
    last = made[0];
  }
  const out: number[] = [];
  for (let t = 0; t < count; t++) if (!dead[t] && V[3 * t] < n && V[3 * t + 1] < n && V[3 * t + 2] < n) out.push(V[3 * t], V[3 * t + 1], V[3 * t + 2]);
  return out;
}
