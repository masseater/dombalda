override NX = 128i;
override NY = 128i;
override NZ = 128i;

struct Law {
  lift: f32,
  weigh: f32,
  curl: f32,
  cool: f32,
  chill: f32,
  thin: f32,
  fade: f32,
  drag: f32,
  shut: f32,
  time: f32,
  seed: f32,
  bleed: f32,
  wide: f32,
}

@group(0) @binding(0) var<uniform> law: Law;
@group(0) @binding(3) var<storage, read_write> flow: array<f32>;
@group(0) @binding(4) var<storage, read_write> stuff: array<f32>;
@group(0) @binding(7) var<storage, read_write> push: array<f32>;

fn cells() -> u32 {
  return u32(NX * NY * NZ);
}

fn dice(c: vec3i) -> vec3f {
  var v = vec3u(c + 32768) * 1664525u + 1013904223u;
  v.x += v.y * v.z + u32(law.seed);
  v.y += v.z * v.x;
  v.z += v.x * v.y;
  v ^= v >> vec3u(16u);
  v.x += v.y * v.z;
  v.y += v.z * v.x;
  v.z += v.x * v.y;
  return vec3f(v >> vec3u(8u)) / 8388608.0 - 1.0;
}

fn noise(p: vec3f) -> vec3f {
  let i = vec3i(floor(p));
  let f = p - floor(p);
  let u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  let a = mix(dice(i), dice(i + vec3i(1, 0, 0)), u.x);
  let b = mix(dice(i + vec3i(0, 1, 0)), dice(i + vec3i(1, 1, 0)), u.x);
  let c = mix(dice(i + vec3i(0, 0, 1)), dice(i + vec3i(1, 0, 1)), u.x);
  let d = mix(dice(i + vec3i(0, 1, 1)), dice(i + vec3i(1, 1, 1)), u.x);
  return mix(mix(a, b, u.y), mix(c, d, u.y), u.z);
}

fn cloudy(p: vec3f) -> vec3f {
  return noise(p) * 0.6 + noise(p * 2.03 + 17.3) * 0.3 + noise(p * 4.1 + 41.9) * 0.15;
}

fn swirl(p: vec3f) -> vec3f {
  let i = vec3i(floor(p));
  let f = p - floor(p);
  let u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  let d = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  let a = dice(i);
  let b = dice(i + vec3i(1, 0, 0));
  let c = dice(i + vec3i(0, 1, 0));
  let e = dice(i + vec3i(1, 1, 0));
  let g = dice(i + vec3i(0, 0, 1));
  let h = dice(i + vec3i(1, 0, 1));
  let j = dice(i + vec3i(0, 1, 1));
  let k = dice(i + vec3i(1, 1, 1));
  let x = d.x * mix(mix(b - a, e - c, u.y), mix(h - g, k - j, u.y), u.z);
  let y = d.y * mix(mix(c - a, e - b, u.x), mix(j - g, k - h, u.x), u.z);
  let z = d.z * mix(mix(g - a, h - b, u.x), mix(j - c, k - e, u.x), u.y);
  return vec3f(y.z - z.y, z.x - x.z, x.y - y.x);
}

struct Cell {
  at: vec3f,
  slot: u32,
  unit: f32,
  size: vec3f,
}

fn cellOf(id: vec3u) -> Cell {
  let slot = id.x + u32(NX) * (id.y + u32(NY) * id.z);
  return Cell(vec3f(id) + 0.5, slot, f32(NX) / law.wide, vec3f(f32(NX), f32(NY), f32(NZ)));
}

fn shove(o: u32, by: vec3f) {
  flow[o] += by.x;
  flow[o + cells()] += by.y;
  flow[o + 2u * cells()] += by.z;
}

fn lay(o: u32, dust: f32, heat: f32) {
  stuff[o] = max(stuff[o], dust);
  stuff[o + cells()] = max(stuff[o + cells()], heat);
}

fn bubbles(p: vec3f) -> f32 {
  let zone = smoothstep(-0.3, 0.3, noise(p * 0.42 + 63.7).x);
  let big = noise(p).x * mix(2.5, 1.1, zone);
  let small = noise(p * 2.27 + 9.7).x * mix(1.1, 2.3, zone);
  let fine = noise(p * 4.6 + 27.1).x * mix(0.6, 2.4, zone);
  return max(0.0, 0.3 + big + small + fine);
}

fn churn(o: u32, c: vec3f, s: f32) {
  let slow = law.time * 0.03;
  let dust = stuff[o];
  let edge = smoothstep(0.02, 0.2, dust) * smoothstep(0.95, 0.4, dust);
  let torn = smoothstep(6.0, 24.0, law.time) * edge;
  let way = swirl(c / 13.0 + slow) * 0.009 + swirl(c / 6.0 - slow) * 0.007;
  shove(o, (way * min(1.0, dust * 1.6) + swirl(c / 2.7 + slow * 2.0) * 0.02 * torn) * s);
}

@compute @workgroup_size(4, 4, 4)
fn burst(@builtin(global_invocation_id) id: vec3u) {
  let cell = cellOf(id);
  let s = cell.unit;
  let c = cell.at / s;
  let away = c - cell.size / s * vec3f(0.5, 0.46, 0.5);
  let r = length(away);
  let out = away / max(r, 0.01);
  push[cell.slot] = 0.0;
  if (r > 44.0) {
    return;
  }
  if (law.time < 0.5) {
    let spray = cloudy(out * 2.3 + 7.0);
    let edge = 9.5 + 4.5 * spray.x + 3.0 * cloudy(c / 5.5).x;
    let k = smoothstep(edge, edge - 2.0, r);
    lay(cell.slot, k, k);
    shove(cell.slot, (out * (1.1 + 3.4 * max(0.0, spray.y + 0.2)) + swirl(c / 5.0) * 0.7) * k * s);
  }
  if (law.time < 20.0 && stuff[cell.slot + cells()] > 0.01) {
    let ease = 1.0 - law.time / 20.0;
    let heat = min(1.0, stuff[cell.slot + cells()] * 1.4);
    push[cell.slot] = 0.2 * ease * heat * bubbles((c + law.time * vec3f(0.2, 0.31, -0.17)) / 7.5);
    stuff[cell.slot] = min(1.0, stuff[cell.slot] + 0.25 * heat);
    shove(cell.slot, swirl(c / 4.2 + law.time * 0.13) * 0.22 * heat * ease * s);
  }
  churn(cell.slot, c, s);
}

@compute @workgroup_size(4, 4, 4)
fn gust(@builtin(global_invocation_id) id: vec3u) {
  let cell = cellOf(id);
  let s = cell.unit;
  let c = cell.at / s;
  let away = c - cell.size / s * vec3f(0.5, 0.0, 0.5);
  let r = length(away.xz);
  let out = vec3f(away.x, 0.0, away.z) / max(r, 0.01);
  push[cell.slot] = 0.0;
  if (law.time < 0.5) {
    let spray = cloudy(vec3f(out.x, 0.3, out.z) * 2.6 + 3.0);
    let lump = cloudy(c / 5.0);
    let edge = 13.0 + 5.0 * spray.x + 3.0 * lump.x;
    let top = 3.4 + 2.0 * spray.z + 2.4 * lump.y;
    let k = smoothstep(edge, edge - 2.0, r) * smoothstep(top, top - 2.0, c.y);
    lay(cell.slot, k, k);
    let rush = out * (2.3 + 3.4 * max(0.0, spray.y + 0.25)) * smoothstep(0.0, 6.0, r);
    shove(cell.slot, (rush + vec3f(0.0, 0.3 + 0.6 * spray.x, 0.0) + swirl(c / 4.2) * 0.8) * k * s);
  }
  if (law.time < 22.0 && stuff[cell.slot + cells()] > 0.01) {
    let ease = 1.0 - law.time / 22.0;
    let heat = min(1.0, stuff[cell.slot + cells()] * 1.4);
    push[cell.slot] = 0.13 * ease * heat * bubbles((c + law.time * vec3f(0.2, 0.31, -0.17)) / 5.2);
    stuff[cell.slot] = min(1.0, stuff[cell.slot] + 0.25 * heat);
    let low = smoothstep(9.0, 1.0, c.y);
    shove(cell.slot, (out * 0.42 * low + swirl(c / 3.4 + law.time * 0.13) * 0.24) * heat * ease * s);
  }
  churn(cell.slot, c, s);
}

@compute @workgroup_size(4, 4, 4)
fn blast(@builtin(global_invocation_id) id: vec3u) {
  let cell = cellOf(id);
  let s = cell.unit;
  let c = cell.at / s;
  let away = c - cell.size / s * vec3f(0.5, 0.4, 0.5);
  let r = length(away);
  let out = away / max(r, 0.01);
  push[cell.slot] = 0.0;
  if (r > 44.0) {
    return;
  }
  if (law.time < 0.5) {
    let spray = cloudy(out * 2.2 + 5.0);
    let edge = 10.0 + 4.0 * spray.x + 3.0 * cloudy(c / 5.5).x;
    let k = smoothstep(edge, edge - 2.5, r);
    let fuel = clamp(0.8 + 1.5 * cloudy(c / 5.0 + 50.0).y, 0.12, 1.15);
    lay(cell.slot, k, k * fuel);
    shove(cell.slot, (out * (1.2 + 2.6 * max(0.0, spray.y + 0.2)) + swirl(c / 5.5) * 0.8) * k * s);
  }
  if (law.time < 16.0 && stuff[cell.slot + cells()] > 0.01) {
    let ease = 1.0 - law.time / 16.0;
    let was = stuff[cell.slot + cells()];
    let heat = min(1.0, was * 1.4);
    push[cell.slot] = 0.26 * ease * heat * bubbles((c * 0.85 + law.time * vec3f(0.2, 0.31, -0.17)) / 7.0);
    stuff[cell.slot] = min(1.0, stuff[cell.slot] + 0.2 * heat);
    stuff[cell.slot + cells()] = min(1.1, was * 1.05);
    shove(cell.slot, swirl(c / 4.6 + law.time * 0.11) * 0.24 * heat * ease * s);
  }
  churn(cell.slot, c, s);
}
