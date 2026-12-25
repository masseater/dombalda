const ARMS = 12;
const STEPS = 512;
const REACH = ARMS * 2;
const SINC = Float32Array.from({ length: (STEPS + 1) * REACH }, (_, at) => {
  const phase = Math.floor(at / REACH) / STEPS;
  const x = (at % REACH) - ARMS + 1 - phase;
  if (Math.abs(x) >= ARMS) return 0;
  const window =
    0.42 + 0.5 * Math.cos((Math.PI * x) / ARMS) + 0.08 * Math.cos((2 * Math.PI * x) / ARMS);
  return (x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x)) * window;
});

export function read(data: Float32Array, spot: number): number {
  const whole = Math.floor(spot);
  const row = Math.round((spot - whole) * STEPS) * REACH;
  let sum = 0;
  for (let tap = 0; tap < REACH; tap++)
    sum += (data[whole + tap - ARMS + 1] ?? 0) * SINC[row + tap]!;
  return sum;
}
