/**
 * Jigsaw geometry. Browser extensions have been drawn as puzzle pieces since the first ones shipped,
 * so the logo, the wall on the home page and the join in the buttons all use the same knob.
 */

/** 1 sticks out, -1 is a notch, 0 is flat. */
export type Side = 1 | -1 | 0;
export type Sides = [top: Side, right: Side, bottom: Side, left: Side];

type Place = (along: number, out: number) => string;

/** Half the width of the knob where it meets the edge, as a share of the edge length. */
const BASE = 0.14;

/** Bézier control points for the knob: along the edge from its centre, then how far out. */
const CURVES = [
  [-0.09, 0, -0.07, 0.015, -0.08, 0.05],
  [-0.09, 0.08, -0.125, 0.09, -0.125, 0.145],
  [-0.125, 0.21, -0.07, 0.245, 0, 0.245],
  [0.07, 0.245, 0.125, 0.21, 0.125, 0.145],
  [0.125, 0.09, 0.09, 0.08, 0.08, 0.05],
  [0.07, 0.015, 0.09, 0, BASE, 0],
];

function curves(place: Place): string {
  return CURVES.map(([a, b, c, d, e, f]) => `C ${place(a, b)} ${place(c, d)} ${place(e, f)}`).join(" ");
}

const point = (x: number, y: number) => `${+x.toFixed(2)} ${+y.toFixed(2)}`;

/** A whole piece whose square body starts at 0,0. Knobs stick out past `size` by about a quarter. */
export function piecePath(size: number, [top, right, bottom, left]: Sides): string {
  const middle = size / 2;
  const edges: [Side, Place][] = [
    [top, (t, out) => point(middle + t * size, -out * size)],
    [right, (t, out) => point(size + out * size, middle + t * size)],
    [bottom, (t, out) => point(middle - t * size, size + out * size)],
    [left, (t, out) => point(-out * size, middle - t * size)],
  ];
  const outline = edges.map(([side, place]) => {
    const knob = side === 0 ? "" : `L ${place(-BASE, 0)} ${curves((t, out) => place(t, out * side))} `;
    return `${knob}L ${place(0.5, 0)}`;
  });
  return `M 0 0 ${outline.join(" ")} Z`;
}

/**
 * Just the knob, sticking out sideways from a vertical edge at x = 0 and centred on y = 0.
 * Without an overlap the path stays open, so a stroke follows the knob but not the edge behind it.
 * With one it is closed that far inside the edge, for a fill that leaves no gap.
 */
export function knobPath(scale: number, direction: "left" | "right", overlap = 0): string {
  const sign = direction === "left" ? -1 : 1;
  const place: Place = (t, out) => point(sign * out * scale, t * scale);
  const outline = `M ${place(-BASE, 0)} ${curves(place)}`;
  return overlap === 0 ? outline : `${outline} H ${-sign * overlap} V ${-BASE * scale} Z`;
}

/** Sides for the piece at a position in a grid, so that every knob meets a notch. */
export function gridSides(row: number, column: number, rows: number, columns: number): Sides {
  const across = (r: number, c: number): Side => ((r * 7 + c * 3) % 2 ? 1 : -1);
  const down = (r: number, c: number): Side => ((r * 5 + c * 3 + 1) % 2 ? 1 : -1);
  return [
    row === 0 ? 0 : (-down(row - 1, column) as Side),
    column === columns - 1 ? 0 : across(row, column),
    row === rows - 1 ? 0 : down(row, column),
    column === 0 ? 0 : (-across(row, column - 1) as Side),
  ];
}
