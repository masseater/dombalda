export interface Tree {
  tri: Float32Array;
  box: Float32Array;
  link: Int32Array;
}

export function frameOf(n: readonly number[]) {
  const [x = 0, y = 0, z = 1] = n;
  const s = z >= 0 ? 1 : -1;
  const a = -1 / (s + z);
  const b = x * y * a;
  return [1 + s * x * x * a, s * b, -s * x, b, s + y * y * a, -y] as const;
}

export function plant(pos: Float32Array, idx: Uint32Array): Tree {
  const n = idx.length / 3;
  const order = new Uint32Array(n);
  const mid = new Float32Array(n * 3);
  for (let t = 0; t < n; t++) {
    order[t] = t;
    for (let k = 0; k < 3; k++)
      mid[t * 3 + k] =
        (pos[idx[t * 3]! * 3 + k]! +
          pos[idx[t * 3 + 1]! * 3 + k]! +
          pos[idx[t * 3 + 2]! * 3 + k]!) /
        3;
  }
  const box: number[] = [];
  const link: number[] = [];
  const build = (from: number, to: number): number => {
    const id = link.length / 2;
    link.push(0, 0);
    const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    const c = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (let i = from; i < to; i++) {
      const t = order[i]!;
      for (let k = 0; k < 3; k++) {
        for (let q = 0; q < 3; q++) {
          const v = pos[idx[t * 3 + q]! * 3 + k]!;
          if (v < b[k]!) b[k] = v;
          if (v > b[k + 3]!) b[k + 3] = v;
        }
        const m = mid[t * 3 + k]!;
        if (m < c[k]!) c[k] = m;
        if (m > c[k + 3]!) c[k + 3] = m;
      }
    }
    box.push(...b);
    if (to - from <= 4) {
      link[id * 2] = -(from + 1);
      link[id * 2 + 1] = to;
      return id;
    }
    const w = [c[3]! - c[0]!, c[4]! - c[1]!, c[5]! - c[2]!];
    const ax = w[0]! >= w[1]! && w[0]! >= w[2]! ? 0 : w[1]! >= w[2]! ? 1 : 2;
    const cutAt = (c[ax]! + c[ax + 3]!) / 2;
    let i = from,
      j = to - 1;
    while (i <= j) {
      if (mid[order[i]! * 3 + ax]! < cutAt) i++;
      else {
        const s = order[i]!;
        order[i] = order[j]!;
        order[j--] = s;
      }
    }
    if (i === from || i === to) i = (from + to) >> 1;
    const l = build(from, i);
    const r = build(i, to);
    link[id * 2] = l;
    link[id * 2 + 1] = r;
    return id;
  };
  if (n) build(0, n);
  const tri = new Float32Array(n * 9);
  order.forEach((t, i) => {
    const a = idx[t * 3]! * 3,
      b = idx[t * 3 + 1]! * 3,
      c = idx[t * 3 + 2]! * 3;
    for (let k = 0; k < 3; k++) {
      tri[i * 9 + k] = pos[a + k]!;
      tri[i * 9 + 3 + k] = pos[b + k]! - pos[a + k]!;
      tri[i * 9 + 6 + k] = pos[c + k]! - pos[a + k]!;
    }
  });
  return { tri, box: Float32Array.from(box), link: Int32Array.from(link) };
}

const stack = new Int32Array(128);
export function cast(
  tree: Tree,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  far: number,
): number {
  const { tri, box, link } = tree;
  if (!link.length) return far;
  const ix = 1 / (dx || 1e-12),
    iy = 1 / (dy || 1e-12),
    iz = 1 / (dz || 1e-12);
  let best = far,
    top = 0;
  stack[top++] = 0;
  while (top) {
    const n = stack[--top]!;
    const b = n * 6;
    const x0 = (box[b]! - ox) * ix,
      x1 = (box[b + 3]! - ox) * ix,
      y0 = (box[b + 1]! - oy) * iy,
      y1 = (box[b + 4]! - oy) * iy,
      z0 = (box[b + 2]! - oz) * iz,
      z1 = (box[b + 5]! - oz) * iz;
    const lo = Math.max(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), 0);
    const hi = Math.min(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1), best);
    if (lo > hi) continue;
    const l = link[n * 2]!;
    if (l >= 0 && !(l === 0)) {
      stack[top++] = l;
      stack[top++] = link[n * 2 + 1]!;
      continue;
    }
    const end = link[n * 2 + 1]!;
    for (let i = -l - 1; i < end; i++) {
      const o = i * 9;
      const e1x = tri[o + 3]!,
        e1y = tri[o + 4]!,
        e1z = tri[o + 5]!,
        e2x = tri[o + 6]!,
        e2y = tri[o + 7]!,
        e2z = tri[o + 8]!;
      const px = dy * e2z - dz * e2y,
        py = dz * e2x - dx * e2z,
        pz = dx * e2y - dy * e2x;
      const det = e1x * px + e1y * py + e1z * pz;
      if (det > -1e-14 && det < 1e-14) continue;
      const inv = 1 / det;
      const sx = ox - tri[o]!,
        sy = oy - tri[o + 1]!,
        sz = oz - tri[o + 2]!;
      const u = (sx * px + sy * py + sz * pz) * inv;
      if (u < 0 || u > 1) continue;
      const qx = sy * e1z - sz * e1y,
        qy = sz * e1x - sx * e1z,
        qz = sx * e1y - sy * e1x;
      const v = (dx * qx + dy * qy + dz * qz) * inv;
      if (v < 0 || u + v > 1) continue;
      const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
      if (t > 1e-6 && t < best) best = t;
    }
  }
  return best;
}
