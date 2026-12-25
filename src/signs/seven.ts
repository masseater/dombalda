const PARTS = [
  "M3 0h18l-4 4H7Z",
  "M22 1v17l-2 2-2-2V5Z",
  "M22 22v17l-4-4V24l2-2Z",
  "M3 40h18l-4-4H7Z",
  "M2 22l2 2v11l-4 4V22Z",
  "M2 1l4 4v13l-2 2-2-2Z",
  "M5 18h14l2 2-2 2H5l-2-2Z",
] as const;

const LIT = [
  "012345",
  "12",
  "01643",
  "01623",
  "5612",
  "05623",
  "054326",
  "012",
  "0123456",
  "012356",
] as const;

const WIDE = 28;

function cell(letter: string, at: number): string {
  const lit = letter === " " ? "" : LIT[Number(letter)]!;
  const parts = PARTS.map((part, n) => {
    const kind = lit.includes(n.toString()) ? "on" : "off";
    return `<path class="${kind}" d="${part}"/>`;
  });
  return `<g transform="translate(${at * WIDE} 0)">` + parts.join("") + "</g>";
}

export function sevens(text: string): string {
  const cells = Array.from(text, cell).join("");
  const wide = text.length * WIDE + 2;
  return (
    `<svg class="sevens" viewBox="0 0 ${wide} 40"><g transform="translate(5 0) skewX(-6)">` +
    cells +
    "</g></svg>"
  );
}
