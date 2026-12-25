const TURNS = 12;
const FIRM = 0.02;

export function chance(weights: readonly number[], edge: readonly number[]): number {
  return 1 / (1 + Math.exp(-edge.reduce((sum, value, at) => sum + value * weights[at]!, 0)));
}

function solved(table: number[][], goal: number[]): number[] {
  const rows = table.map((row, at) => [...row, goal[at]!]);
  for (let at = 0; at < rows.length; at++) {
    const lead = rows[at]!;
    const top = lead[at]!;
    for (const row of rows)
      if (row !== lead) {
        const share = row[at]! / top;
        for (let to = at; to < row.length; to++) row[to]! -= lead[to]! * share;
      }
  }
  return rows.map((row, at) => row.at(-1)! / row[at]!);
}

export function weighed(readings: readonly { edge: readonly number[]; won: boolean }[]): number[] {
  const wide = readings[0]?.edge.length ?? 0;
  let weights = Array.from({ length: wide }, () => 0);
  for (let turn = 0; turn < TURNS; turn++) {
    const slope = weights.map((weight) => -weight * FIRM * readings.length);
    const bend = weights.map((_, row) =>
      weights.map((_each, column) => (row === column ? FIRM * readings.length : 0)),
    );
    for (const { edge, won } of readings) {
      const guess = chance(weights, edge);
      for (let row = 0; row < wide; row++) {
        slope[row]! += edge[row]! * ((won ? 1 : 0) - guess);
        for (let column = 0; column < wide; column++)
          bend[row]![column]! += edge[row]! * edge[column]! * guess * (1 - guess);
      }
    }
    const step = solved(bend, slope);
    weights = weights.map((weight, at) => weight + step[at]!);
  }
  return weights;
}
