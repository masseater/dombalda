struct Level {
  size: vec3i,
  start: u32,
  half: vec3i,
  below: u32,
  color: i32,
  shut: i32,
}

@group(0) @binding(0) var<uniform> level: Level;
@group(0) @binding(1) var<storage, read_write> press: array<f32>;
@group(0) @binding(2) var<storage, read_write> goal: array<f32>;
@group(0) @binding(3) var<storage, read_write> flow: array<f32>;
@group(0) @binding(4) var<storage, read> push: array<f32>;

fn slot(c: vec3i, size: vec3i) -> u32 {
  return u32(c.x + size.x * (c.y + size.y * c.z));
}

fn pressed(c: vec3i, size: vec3i, start: u32) -> f32 {
  var at = c;
  if (level.shut == 1 && at.y < 0) {
    at.y = 0;
  }
  if (any(at < vec3i(0)) || any(at >= size)) {
    return 0.0;
  }
  return press[start + slot(at, size)];
}

fn around(c: vec3i) -> f32 {
  let n = level.size;
  let f = level.start;
  return pressed(c - vec3i(1, 0, 0), n, f) + pressed(c + vec3i(1, 0, 0), n, f)
    + pressed(c - vec3i(0, 1, 0), n, f) + pressed(c + vec3i(0, 1, 0), n, f)
    + pressed(c - vec3i(0, 0, 1), n, f) + pressed(c + vec3i(0, 0, 1), n, f);
}

@compute @workgroup_size(4, 4, 4)
fn part(@builtin(global_invocation_id) id: vec3u) {
  let c = vec3i(id);
  let n = level.size;
  let o = slot(c, n);
  let all = u32(n.x * n.y * n.z);
  let next = vec3i(min(c.x + 1, n.x - 1), min(c.y + 1, n.y - 1), min(c.z + 1, n.z - 1));
  let gone = flow[slot(vec3i(next.x, c.y, c.z), n)] - flow[o]
    + flow[slot(vec3i(c.x, next.y, c.z), n) + all] - flow[o + all]
    + flow[slot(vec3i(c.x, c.y, next.z), n) + 2u * all] - flow[o + 2u * all];
  goal[o] = push[o] - gone;
}

@compute @workgroup_size(4, 4, 4)
fn relax(@builtin(global_invocation_id) id: vec3u) {
  let n = level.size;
  let y = i32(id.y);
  let z = i32(id.z);
  let c = vec3i(i32(id.x) * 2 + ((y + z + level.color) & 1), y, z);
  if (any(c >= n)) {
    return;
  }
  let o = level.start + slot(c, n);
  let sum = goal[o] + around(c);
  if (level.shut == 1 && c.y == 0) {
    press[o] = (sum - press[o]) / 5.0;
  } else {
    press[o] = sum / 6.0;
  }
}

@compute @workgroup_size(4, 4, 4)
fn fall(@builtin(global_invocation_id) id: vec3u) {
  let c = vec3i(id);
  let n = level.size;
  if (any(c >= level.half)) {
    return;
  }
  var left = 0.0;
  for (var k = 0; k < 8; k++) {
    let fine = c * 2 + vec3i(k & 1, (k >> 1) & 1, k >> 2);
    let o = level.start + slot(fine, n);
    left += goal[o] - (6.0 * press[o] - around(fine));
  }
  let below = level.below + slot(c, level.half);
  goal[below] = left * 0.5;
  press[below] = 0.0;
}

@compute @workgroup_size(4, 4, 4)
fn climb(@builtin(global_invocation_id) id: vec3u) {
  let c = vec3i(id);
  if (any(c >= level.size)) {
    return;
  }
  let up = c >> vec3u(1u);
  let side = (c & vec3i(1)) * 2 - 1;
  var sum = 0.0;
  for (var k = 0; k < 8; k++) {
    let far = vec3i(k & 1, (k >> 1) & 1, k >> 2);
    let share = vec3f(0.75) - vec3f(far) * 0.5;
    sum += pressed(up + far * side, level.half, level.below) * share.x * share.y * share.z;
  }
  press[level.start + slot(c, level.size)] += sum;
}

@compute @workgroup_size(4, 4, 4)
fn free(@builtin(global_invocation_id) id: vec3u) {
  let c = vec3i(id);
  let n = level.size;
  let o = slot(c, n);
  let all = u32(n.x * n.y * n.z);
  let here = press[o];
  flow[o] -= here - pressed(c - vec3i(1, 0, 0), n, 0u);
  flow[o + all] -= here - pressed(c - vec3i(0, 1, 0), n, 0u);
  flow[o + 2u * all] -= here - pressed(c - vec3i(0, 0, 1), n, 0u);
  if (level.shut == 1 && c.y == 0) {
    flow[o + all] = 0.0;
  }
}
