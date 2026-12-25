import { TAU } from "#/math.ts";

const SPACE = "http://www.w3.org/2000/svg";

type Spot = readonly [number, number];

function rounded(spots: readonly Spot[]): string {
  const near = ([x, y]: Spot) => x.toFixed(2) + " " + y.toFixed(2);
  const between = (at: number) => {
    const [ax, ay] = spots.at(at)!;
    const [bx, by] = spots[(at + 1) % spots.length]!;
    return near([(ax + bx) / 2, (ay + by) / 2]);
  };
  return (
    "M" + between(-1) + spots.map((spot, at) => "Q" + near(spot) + " " + between(at)).join("") + "Z"
  );
}

function around(turn: number, far: number): Spot {
  return [12 + Math.cos(turn) * far, 12 + Math.sin(turn) * far];
}

function swirl(): string {
  const petals = Array.from({ length: 72 }, (_, at) => {
    const turn = (at / 72) * TAU;
    return around(turn, 10.6 + Math.cos(turn * 12) * 0.95);
  });
  const edge = (wide: number) =>
    Array.from({ length: 34 }, (_, at) =>
      around(at * 0.29 + 0.4, 0.9 + at * 0.19 + wide * Math.min(1, 0.4 + at / 12)),
    );
  return rounded(petals) + rounded([...edge(0.78), ...edge(-0.78).reverse()]);
}

const SIGNS = {
  hashi: "M2.4 1.9 5.6.8 12.6 22.3 11.3 23.2ZM21.6 1.9 18.4.8 11.4 22.3 12.7 23.2Z",
  aku: "M5.6 19.5a4.6 4.6 0 0 1-.9-9.1A5.6 5.6 0 0 1 14 6a5 5 0 0 1 6.8 5.6 4.1 4.1 0 0 1-1.7 7.9ZM8.6 11.2a2 2 0 1 0 .01 0ZM14.8 12.6a1.6 1.6 0 1 0 .01 0Z",
  shime:
    "M1.5 12.4h21a10.4 9 0 0 1-6.3 7.8v2.4H7.8v-2.4A10.4 9 0 0 1 1.5 12.4ZM5.8 10.9V6.2a1.3 1.3 0 0 1 2.6 0v4.7ZM10.7 10.9v-8a1.3 1.3 0 0 1 2.6 0v8ZM15.6 10.9V5a1.3 1.3 0 0 1 2.6 0v5.9Z",
  ladle: "M19.6.9 22 1.9 16.7 12.2a7.4 7 0 1 1-2.6-1.6Z",
  bag: "M7.6 1.8c1.5 1.4 2.9 1.4 4.4.2 1.5 1.2 2.9 1.2 4.4-.2L14.9 6.6H9.1ZM8.4 8.2h7.2c3.6 2 6.2 5.2 6.2 8.4 0 3.9-3.8 5.8-9.8 5.8s-9.8-1.9-9.8-5.8c0-3.2 2.6-6.4 6.2-8.4Z",
  core: "M3.4 3.6 6.3 5 9.1 3.6 12 5l2.9-1.4L17.7 5l2.9-1.4v16.8L17.7 19l-2.8 1.4L12 19l-2.9 1.4L6.3 19l-2.9 1.4ZM12 8 8.4 12 12 16 15.6 12Z",
  naruto: swirl(),
  ways: "M12 .8 16 6.4H8ZM12 23.2 8 17.6h8ZM.8 12 6.4 8v8ZM23.2 12 17.6 16V8ZM12 8.6a3.4 3.4 0 1 0 .01 0Z",
  rest: "M6.6 1.5h3.6v14H6.6ZM13.8 1.5h3.6v14h-3.6ZM2.4 17h19.2l-1.8 5.2H4.2Z",
  mouse:
    "M12 .8a7.6 7.6 0 0 1 7.6 7.6v7.2a7.6 7.6 0 0 1-15.2 0V8.4A7.6 7.6 0 0 1 12 .8ZM13 3v7.2h4.6V8.4A5.6 5.6 0 0 0 13 3ZM6.4 12.2v3.4a5.6 5.6 0 0 0 11.2 0v-3.4Z",
  swap: "M7.2 3.2 1 8.8l6.2 5.6v-3.9h9.6V7.1H7.2ZM16.8 9.6 23 15.2l-6.2 5.6v-3.9H7.2v-3.4h9.6Z",
  chili:
    "M15.2 1.2c1.3.9 2 2.2 2 3.7 2.6 1.2 3.6 4 2.6 7.2C18 18 11.6 22.4 2.6 22.8 8 20.4 10.6 17 11.4 12.4c.5-3 1.7-5.4 3.8-6.9.1-1.2-.2-2.2-1-3Z",
  leaf: "M12 .8c5.6 3.2 9 7.6 9 12.2 0 4.6-3.2 8.2-7.9 9.9V16l4.3-3.7-1.1-1.3-3.2 2.7V6.4h-2.2v7.3L7.7 11l-1.1 1.3 4.3 3.7v6.9C6.2 21.2 3 17.6 3 13 3 8.4 6.4 4 12 .8Z",
} as const;

export type Sign = keyof typeof SIGNS;

export function drawing(box: string, name: string, inner: string): SVGSVGElement {
  const svg = document.createElementNS(SPACE, "svg");
  svg.setAttribute("viewBox", box);
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", name);
  svg.innerHTML = inner;
  return svg;
}

export function sign(name: Sign, more = ""): SVGSVGElement {
  return drawing(
    "0 0 24 24",
    `sign sign-${name} ${more}`,
    `<path fill-rule="evenodd" d="${SIGNS[name]}"/>`,
  );
}

const lines = new Map<Sign, Path2D>();

export function inked(name: Sign): Path2D {
  const kept = lines.get(name) ?? new Path2D(SIGNS[name]);
  lines.set(name, kept);
  return kept;
}

const GAPS = [
  [13, 9, 0.7],
  [36.5, 14, 0.9],
  [9.6, 31, 0.6],
  [30, 40.4, 0.8],
  [21, 17.5, 0.5],
  [31.4, 28, 0.6],
] as const;

export function hanko(name = ""): SVGSVGElement {
  return drawing(
    "0 0 48 48",
    "hanko " + name,
    '<circle class="hanko-ring" cx="24" cy="24" r="21.4"/><path class="hanko-mark" fill-rule="evenodd" transform="translate(6.6 6.6) scale(1.45)" d="' +
      SIGNS.naruto +
      '"/>' +
      GAPS.map(
        ([x, y, r]) => '<circle class="hanko-gap" cx="' + x + '" cy="' + y + '" r="' + r + '"/>',
      ).join(""),
  );
}
