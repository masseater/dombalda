function hashed(x: number, y: number, z: number): number {
  let code = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647);
  code = Math.imul(code ^ (code >>> 13), 1274126177);
  return ((code ^ (code >>> 16)) >>> 0) / 4294967295;
}

export function mottle(x: number, y: number, z = 0): number {
  const [ix, iy, iz] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [fx, fy, fz] = [x - ix, y - iy, z - iz].map((each) => each * each * (3 - 2 * each)) as [
    number,
    number,
    number,
  ];
  const row = (j: number, k: number) =>
    hashed(ix, iy + j, iz + k) * (1 - fx) + hashed(ix + 1, iy + j, iz + k) * fx;
  const layer = (k: number) => row(0, k) * (1 - fy) + row(1, k) * fy;
  return layer(0) * (1 - fz) + layer(1) * fz;
}

export function vein(x: number, y: number, z = 0): number {
  return 1 - Math.abs(mottle(x, y, z) * 2 - 1);
}
