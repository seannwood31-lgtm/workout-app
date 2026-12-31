// Where a photo sits behind the round frame when picking a profile picture. Pure sums, no React.
export type Size = { width: number; height: number };
/** x and y are the part of the photo in the middle of the frame, from 0 to 1. zoom 1 just fills the frame. */
export type View = { x: number; y: number; zoom: number };
const side = (p: Size, v: View) => Math.min(p.width, p.height) / v.zoom;
const keep = (n: number, half: number) => Math.min(1 - half, Math.max(half, n));
/** Moves the photo by a part of the frame, and never past its edge. */
export const slide = (p: Size, v: View, dx: number, dy: number): View => {
  const s = side(p, v);
  return { zoom: v.zoom, x: keep(v.x - (dx * s) / p.width, s / p.width / 2), y: keep(v.y - (dy * s) / p.height, s / p.height / 2) };
};
/** The square to cut out, in the photo's own pixels. */
export const square = (p: Size, v: View) => {
  const s = Math.max(1, Math.floor(side(p, v)));
  return { originX: Math.max(0, Math.min(p.width - s, Math.round(v.x * p.width - s / 2))), originY: Math.max(0, Math.min(p.height - s, Math.round(v.y * p.height - s / 2))), width: s, height: s };
};
/** Where to draw the whole photo so that square fills the frame. */
export const fit = (p: Size, v: View, frame: number) => {
  const k = frame / side(p, v);
  return { width: p.width * k, height: p.height * k, left: frame / 2 - v.x * p.width * k, top: frame / 2 - v.y * p.height * k };
};
