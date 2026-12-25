function hashed(x: number, y: number, z: number): number {
  let code = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647);
  code = Math.imul(code ^ (code >>> 13), 1274126177);
  return ((code ^ (code >>> 16)) >>> 0) / 4294967295;
}

function rowOf(x: number, y: number, z: number, share: number): number {
  return hashed(x, y, z) * (1 - share) + hashed(x + 1, y, z) * share;
}

export function mottle(x: number, y: number, z = 0): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const dx = x - ix;
  const dy = y - iy;
  const dz = z - iz;
  const fx = dx * dx * (3 - 2 * dx);
  const fy = dy * dy * (3 - 2 * dy);
  const fz = dz * dz * (3 - 2 * dz);
  const near = rowOf(ix, iy, iz, fx) * (1 - fy) + rowOf(ix, iy + 1, iz, fx) * fy;
  if (fz === 0) return near;
  const far = rowOf(ix, iy, iz + 1, fx) * (1 - fy) + rowOf(ix, iy + 1, iz + 1, fx) * fy;
  return near * (1 - fz) + far * fz;
}

export function vein(x: number, y: number, z = 0): number {
  return 1 - Math.abs(mottle(x, y, z) * 2 - 1);
}
