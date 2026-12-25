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
}

@group(0) @binding(0) var<uniform> law: Law;
@group(0) @binding(1) var<storage, read> flow: array<f32>;
@group(0) @binding(2) var<storage, read> stuff: array<f32>;
@group(0) @binding(3) var<storage, read_write> newFlow: array<f32>;
@group(0) @binding(4) var<storage, read_write> newStuff: array<f32>;
@group(0) @binding(5) var<storage, read> guessFlow: array<f32>;
@group(0) @binding(6) var<storage, read> guessStuff: array<f32>;
@group(0) @binding(8) var<storage, read_write> whirl: array<vec4f>;
@group(0) @binding(9) var<storage, read_write> onward: array<vec4f>;

fn cells() -> u32 {
  return u32(NX * NY * NZ);
}

fn slot(c: vec3i) -> u32 {
  return u32(c.x + NX * (c.y + NY * c.z));
}

fn held(c: vec3i) -> vec3i {
  return clamp(c, vec3i(0), vec3i(NX, NY, NZ) - 1);
}

struct Spot {
  base: u32,
  part: vec3f,
}

fn spotted(q: vec3f) -> Spot {
  let p = clamp(q, vec3f(0.0), vec3f(f32(NX), f32(NY), f32(NZ)) - 1.002);
  let i = vec3i(p);
  return Spot(slot(i), p - vec3f(i));
}

fn mixed(a: vec4f, b: vec4f, f: vec3f) -> f32 {
  let s = mix(a, b, f.z);
  let t = mix(s.xy, s.zw, f.y);
  return mix(t.x, t.y, f.x);
}

fn flowed(plane: u32, q: vec3f) -> f32 {
  let s = spotted(q);
  let o = s.base + plane * cells();
  let x = u32(NX);
  let z = u32(NX * NY);
  return mixed(
    vec4f(flow[o], flow[o + 1u], flow[o + x], flow[o + x + 1u]),
    vec4f(flow[o + z], flow[o + z + 1u], flow[o + z + x], flow[o + z + x + 1u]),
    s.part,
  );
}

struct Read {
  value: f32,
  low: f32,
  high: f32,
}

fn flowedWithin(plane: u32, q: vec3f) -> Read {
  let s = spotted(q);
  let o = s.base + plane * cells();
  let x = u32(NX);
  let z = u32(NX * NY);
  let a = vec4f(flow[o], flow[o + 1u], flow[o + x], flow[o + x + 1u]);
  let b = vec4f(flow[o + z], flow[o + z + 1u], flow[o + z + x], flow[o + z + x + 1u]);
  let low = min(a, b);
  let high = max(a, b);
  return Read(
    mixed(a, b, s.part),
    min(min(low.x, low.y), min(low.z, low.w)),
    max(max(high.x, high.y), max(high.z, high.w)),
  );
}

fn stuffed(plane: u32, q: vec3f) -> Read {
  let s = spotted(q);
  let o = s.base + plane * cells();
  let x = u32(NX);
  let z = u32(NX * NY);
  let a = vec4f(stuff[o], stuff[o + 1u], stuff[o + x], stuff[o + x + 1u]);
  let b = vec4f(stuff[o + z], stuff[o + z + 1u], stuff[o + z + x], stuff[o + z + x + 1u]);
  let low = min(a, b);
  let high = max(a, b);
  return Read(
    mixed(a, b, s.part),
    min(min(low.x, low.y), min(low.z, low.w)),
    max(max(high.x, high.y), max(high.z, high.w)),
  );
}

fn guessedFlow(plane: u32, q: vec3f) -> f32 {
  let s = spotted(q);
  let o = s.base + plane * cells();
  let x = u32(NX);
  let z = u32(NX * NY);
  return mixed(
    vec4f(guessFlow[o], guessFlow[o + 1u], guessFlow[o + x], guessFlow[o + x + 1u]),
    vec4f(guessFlow[o + z], guessFlow[o + z + 1u], guessFlow[o + z + x], guessFlow[o + z + x + 1u]),
    s.part,
  );
}

fn guessedStuff(plane: u32, q: vec3f) -> f32 {
  let s = spotted(q);
  let o = s.base + plane * cells();
  let x = u32(NX);
  let z = u32(NX * NY);
  return mixed(
    vec4f(guessStuff[o], guessStuff[o + 1u], guessStuff[o + x], guessStuff[o + x + 1u]),
    vec4f(guessStuff[o + z], guessStuff[o + z + 1u], guessStuff[o + z + x], guessStuff[o + z + x + 1u]),
    s.part,
  );
}

fn speed(p: vec3f) -> vec3f {
  return vec3f(
    flowed(0u, p - vec3f(0.0, 0.5, 0.5)),
    flowed(1u, p - vec3f(0.5, 0.0, 0.5)),
    flowed(2u, p - vec3f(0.5, 0.5, 0.0)),
  );
}

fn gone(p: vec3f, way: f32) -> vec4f {
  return vec4f(-speed(p - speed(p) * 0.5 * way) * way, 0.0);
}

@compute @workgroup_size(4, 4, 4)
fn drift(@builtin(global_invocation_id) id: vec3u) {
  let o = slot(vec3i(id));
  let p = vec3f(id) + 0.5;
  whirl[o] = gone(p, 1.0);
  onward[o] = gone(p, -1.0);
}

fn beside(c: vec3i, axis: u32) -> u32 {
  var step = vec3i(0);
  step[axis] = 1;
  return slot(held(c - step));
}

@compute @workgroup_size(4, 4, 4)
fn guess(@builtin(global_invocation_id) id: vec3u) {
  let c = vec3f(id);
  let o = slot(vec3i(id));
  for (var axis = 0u; axis < 3u; axis++) {
    let back = 0.5 * (whirl[o].xyz + whirl[beside(vec3i(id), axis)].xyz);
    newFlow[o + axis * cells()] = flowed(axis, c + back);
  }
  let back = c + whirl[o].xyz;
  newStuff[o] = stuffed(0u, back).value;
  newStuff[o + cells()] = stuffed(1u, back).value;
}

fn settled(was: f32, first: f32, again: f32, within: Read) -> f32 {
  let better = first + 0.5 * (was - again);
  if (better < within.low || better > within.high) {
    return first;
  }
  return better;
}

@compute @workgroup_size(4, 4, 4)
fn carry(@builtin(global_invocation_id) id: vec3u) {
  let c = vec3f(id);
  let o = slot(vec3i(id));
  for (var axis = 0u; axis < 3u; axis++) {
    let at = o + axis * cells();
    let near = beside(vec3i(id), axis);
    let within = flowedWithin(axis, c + 0.5 * (whirl[o].xyz + whirl[near].xyz));
    let again = guessedFlow(axis, c + 0.5 * (onward[o].xyz + onward[near].xyz));
    newFlow[at] = settled(flow[at], guessFlow[at], again, within);
  }
  for (var kind = 0u; kind < 2u; kind++) {
    let at = o + kind * cells();
    let within = stuffed(kind, c + whirl[o].xyz);
    newStuff[at] = settled(stuff[at], guessStuff[at], guessedStuff(kind, c + onward[o].xyz), within);
  }
}

@compute @workgroup_size(4, 4, 4)
fn urge(@builtin(global_invocation_id) id: vec3u) {
  let c = vec3i(id);
  let o = slot(c);
  let under = slot(held(c - vec3i(0, 1, 0)));
  let dust = 0.5 * (newStuff[o] + newStuff[under]);
  let heat = 0.5 * (newStuff[o + cells()] + newStuff[under + cells()]);
  let keep = 1.0 - law.drag;
  let far = vec3f(c) / vec3f(f32(NX), f32(NY), f32(NZ)) * 2.0 - 1.0;
  let sides = max(abs(far.x), max(abs(far.z), select(abs(far.y), far.y, law.shut > 0.5)));
  let rim = keep * (1.0 - 0.35 * smoothstep(0.86, 1.0, sides));
  newFlow[o] *= rim;
  newFlow[o + cells()] = newFlow[o + cells()] * rim + law.lift * heat - law.weigh * dust;
  newFlow[o + 2u * cells()] *= rim;
}

@compute @workgroup_size(4, 4, 4)
fn wane(@builtin(global_invocation_id) id: vec3u) {
  let o = slot(vec3i(id));
  let heat = newStuff[o + cells()];
  newStuff[o + cells()] = max(0.0, heat - law.cool * heat * heat * heat - law.chill);
  newStuff[o] = max(0.0, newStuff[o] * law.fade - law.thin);
}

fn warm(c: vec3i) -> f32 {
  return newStuff[slot(held(c)) + cells()];
}

@compute @workgroup_size(4, 4, 4)
fn soak(@builtin(global_invocation_id) id: vec3u) {
  let c = vec3i(id);
  let here = warm(c);
  let sum = warm(c - vec3i(1, 0, 0)) + warm(c + vec3i(1, 0, 0))
    + warm(c - vec3i(0, 1, 0)) + warm(c + vec3i(0, 1, 0))
    + warm(c - vec3i(0, 0, 1)) + warm(c + vec3i(0, 0, 1));
  whirl[slot(c)] = vec4f(here + law.bleed * (sum - 6.0 * here), 0.0, 0.0, 0.0);
}

@compute @workgroup_size(4, 4, 4)
fn dried(@builtin(global_invocation_id) id: vec3u) {
  let o = slot(vec3i(id));
  newStuff[o + cells()] = whirl[o].x;
}

fn mid(c: vec3i) -> vec3f {
  let a = held(c);
  let o = slot(a);
  let x = slot(held(a + vec3i(1, 0, 0)));
  let y = slot(held(a + vec3i(0, 1, 0)));
  let z = slot(held(a + vec3i(0, 0, 1)));
  return 0.5 * vec3f(
    newFlow[o] + newFlow[x],
    newFlow[o + cells()] + newFlow[y + cells()],
    newFlow[o + 2u * cells()] + newFlow[z + 2u * cells()],
  );
}

@compute @workgroup_size(4, 4, 4)
fn turnings(@builtin(global_invocation_id) id: vec3u) {
  let c = vec3i(id);
  let x = mid(c + vec3i(1, 0, 0)) - mid(c - vec3i(1, 0, 0));
  let y = mid(c + vec3i(0, 1, 0)) - mid(c - vec3i(0, 1, 0));
  let z = mid(c + vec3i(0, 0, 1)) - mid(c - vec3i(0, 0, 1));
  let turn = 0.5 * vec3f(y.z - z.y, z.x - x.z, x.y - y.x);
  whirl[slot(c)] = vec4f(turn, length(turn));
}

fn spun(c: vec3i) -> vec3f {
  if (any(c < vec3i(1)) || any(c >= vec3i(NX, NY, NZ) - 1)) {
    return vec3f(0.0);
  }
  let slope = vec3f(
    whirl[slot(c + vec3i(1, 0, 0))].w - whirl[slot(c - vec3i(1, 0, 0))].w,
    whirl[slot(c + vec3i(0, 1, 0))].w - whirl[slot(c - vec3i(0, 1, 0))].w,
    whirl[slot(c + vec3i(0, 0, 1))].w - whirl[slot(c - vec3i(0, 0, 1))].w,
  );
  return cross(slope / (length(slope) + 1e-5), whirl[slot(c)].xyz) * law.curl;
}

@compute @workgroup_size(4, 4, 4)
fn curl(@builtin(global_invocation_id) id: vec3u) {
  let c = vec3i(id);
  let o = slot(c);
  let here = spun(c);
  newFlow[o] += 0.5 * (here.x + spun(c - vec3i(1, 0, 0)).x);
  newFlow[o + cells()] += 0.5 * (here.y + spun(c - vec3i(0, 1, 0)).y);
  newFlow[o + 2u * cells()] += 0.5 * (here.z + spun(c - vec3i(0, 0, 1)).z);
  if (law.shut > 0.5 && c.y == 0) {
    newFlow[o + cells()] = 0.0;
  }
}
