const HALF_TURN = 360;

export interface Space {
  left: number;
  top: number;
  width: number;
  height: number;
}

export function besides(room: HTMLElement, machine: HTMLElement): Space {
  const box = machine.getBoundingClientRect();
  const wide = window.innerWidth;
  const high = window.innerHeight;
  const top = Number.parseFloat(getComputedStyle(room).paddingTop);
  return wide / high < 0.9
    ? { left: 0, top, width: wide, height: box.top - top }
    : { left: 0, top, width: box.left, height: high - top };
}

export function framing(
  { left, top, width, height }: Space,
  subject: { wide: number; high: number },
  fov: number,
): { fov: number; far: number; right: number; up: number } {
  const wide = window.innerWidth;
  const high = window.innerHeight;
  const spread = 2 * Math.tan((fov * Math.PI) / HALF_TURN);
  return {
    fov,
    far: Math.max((subject.high * high) / height, (subject.wide * high) / width) / spread,
    right: (left + width / 2) / wide - 0.5,
    up: 0.5 - (top + height / 2) / high,
  };
}
