override NX = 128i;
override NY = 128i;
override NZ = 128i;

struct Beam {
  slice: i32,
  axis: i32,
  way: i32,
  res: i32,
  thick: f32,
  shade: f32,
  spread: f32,
  zoom: f32,
  heart: vec3f,
  tilt: f32,
  fire: f32,
  flat: f32,
}

@group(0) @binding(0) var<uniform> beam: Beam;
@group(0) @binding(1) var<storage, read> stuff: array<f32>;
@group(0) @binding(2) var<storage, read_write> lit: array<f32>;
@group(0) @binding(3) var<storage, read> before: array<vec2f>;
@group(0) @binding(4) var<storage, read_write> after: array<vec2f>;
@group(0) @binding(5) var<storage, read> shone: array<f32>;
@group(0) @binding(6) var<storage, read_write> shot: array<u32>;

fn size() -> vec3i {
  return vec3i(NX, NY, NZ);
}

fn cells() -> u32 {
  return u32(NX * NY * NZ);
}

fn slot(c: vec3i) -> u32 {
  return u32(c.x + NX * (c.y + NY * c.z));
}

fn turned(a: vec2i) -> vec3i {
  if (beam.axis == 0) {
    return vec3i(beam.slice, a);
  }
  if (beam.axis == 1) {
    return vec3i(a.x, beam.slice, a.y);
  }
  return vec3i(a, beam.slice);
}

fn wide() -> vec2i {
  if (beam.axis == 0) {
    return vec2i(NY, NZ);
  }
  if (beam.axis == 1) {
    return vec2i(NX, NZ);
  }
  return vec2i(NX, NY);
}

fn came(a: vec2i, n: vec2i) -> vec2f {
  if (any(a < vec2i(0)) || any(a >= n)) {
    return vec2f(1.0);
  }
  return before[a.x + n.x * a.y];
}

@compute @workgroup_size(8, 8, 1)
fn shine(@builtin(global_invocation_id) id: vec3u) {
  let a = vec2i(id.xy);
  let n = wide();
  if (any(a >= n)) {
    return;
  }
  let c = turned(a);
  let last = size()[beam.axis] - 1;
  var here = vec2f(1.0);
  if (beam.slice != select(0, last, beam.way == 0)) {
    let side = came(a - vec2i(1, 0), n) + came(a + vec2i(1, 0), n)
      + came(a - vec2i(0, 1), n) + came(a + vec2i(0, 1), n);
    here = mix(came(a, n), side * 0.25, vec2f(beam.spread, min(1.0, beam.spread * 1.7)));
  }
  let body = stuff[slot(c)] * beam.thick * beam.shade * vec2f(1.0, 0.28);
  let mid = here * exp(-0.5 * body);
  lit[slot(c) + u32(beam.axis + 3 * beam.way) * cells()] = mid.x * 0.62 + mid.y * 0.38;
  after[a.x + n.x * a.y] = here * exp(-body);
}

struct Spot {
  base: u32,
  part: vec3f,
}

fn corners(s: Spot) -> array<f32, 8> {
  let f = s.part;
  let g = 1.0 - f;
  return array<f32, 8>(
    g.x * g.y * g.z, f.x * g.y * g.z, g.x * f.y * g.z, f.x * f.y * g.z,
    g.x * g.y * f.z, f.x * g.y * f.z, g.x * f.y * f.z, f.x * f.y * f.z,
  );
}

fn offsets() -> array<u32, 8> {
  let x = u32(NX);
  let z = u32(NX * NY);
  return array<u32, 8>(0u, 1u, x, x + 1u, z, z + 1u, z + x, z + x + 1u);
}

@compute @workgroup_size(8, 8, 1)
fn look(@builtin(global_invocation_id) id: vec3u) {
  let res = beam.res;
  if (any(vec2i(id.xy) >= vec2i(res))) {
    return;
  }
  let high = vec3f(size());
  let span = f32(NX) / beam.zoom;
  let c = cos(beam.tilt);
  let s = sin(beam.tilt);
  let into = vec3f(0.0, -s, -c);
  let up = vec3f(0.0, c, -s);
  let heart = beam.heart * high;
  let far = f32(NX) * 0.75;
  let o = offsets();
  var sum = array<f32, 9>();
  for (var k = 0; k < 4; k++) {
    let sub = vec2f(f32(k & 1), f32(k >> 1)) * 0.5 + 0.25;
    let q = (vec2f(id.xy) + sub) / f32(res) - 0.5;
    let start = heart + vec3f(q.x * span, 0.0, 0.0) - up * q.y * span / beam.flat - into * far;
    var clear = 1.0;
    for (var t = 0.0; t < far * 2.0 && clear > 0.004; t += 1.0) {
      let p = start + into * t - 0.5;
      if (any(p < vec3f(0.0)) || any(p > high - 1.01)) {
        continue;
      }
      let i = vec3i(p);
      let spot = Spot(slot(i), p - vec3f(i));
      let w = corners(spot);
      var dust = 0.0;
      var heat = 0.0;
      for (var n = 0; n < 8; n++) {
        dust += stuff[spot.base + o[n]] * w[n];
        heat += stuff[spot.base + o[n] + cells()] * w[n];
      }
      let aside = (p - heart) * 2.0 / span;
      let out = vec2f(aside.x, dot(aside, up) * beam.flat);
      let worn = smoothstep(0.9, 1.0, sqrt(sqrt(dot(out * out, out * out))));
      dust = max(0.0, dust - worn * 1.15);
      heat = max(0.0, heat - worn * 1.15);
      let body = dust * beam.thick;
      if (body + heat * beam.fire < 1e-4) {
        continue;
      }
      let take = clear * (1.0 - exp(-body));
      for (var l = 0u; l < 6u; l++) {
        var light = 0.0;
        for (var n = 0; n < 8; n++) {
          light += shone[spot.base + o[n] + l * cells()] * w[n];
        }
        sum[l] += take * light;
      }
      sum[6] += take;
      sum[7] += take * (t / far - 1.0);
      sum[8] += clear * (1.0 - exp(-body - 0.02)) * heat * heat * beam.fire;
      clear *= exp(-body);
    }
  }
  let cover = sum[6] * 0.25;
  let e = max(sum[6], 1e-5);
  var last = clamp(0.5 - sum[7] / e, 0.0, 1.0);
  if (beam.fire > 0.0) {
    last = sqrt(clamp(sum[8] * 0.25, 0.0, 1.0));
  }
  let at = (id.x + u32(res) * id.y) * 2u;
  shot[at] = pack4x8unorm(vec4f(sum[0] / e, sum[1] / e, sum[5] / e, cover));
  shot[at + 1u] = pack4x8unorm(vec4f(sum[3] / e, sum[4] / e, sum[2] / e, last));
}
