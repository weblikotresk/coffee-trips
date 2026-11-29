// Positions measured from the Figma export (Frame 2 / Frame 7, 1145×571 units).
import type { TextStyle } from "./text.js";
import type { RadarGeometry, RadarStyle } from "./radar.js";

/** Output PNG = width × height × scale (4580×2284). */
export const CARD = { width: 1145, height: 571, scale: 4 };

export const COLORS = {
  ink: "#2C3B4E",
  accent: "#F2572B",
  paper: "#F9F2E0",
  center: "#EDE7D8",
};

export const FRONT = {
  /** Squared paper on the front: horizontal line i is at y = origin + i * pitch. Text baselines sit on these lines. */
  grid: { origin: 73.3, pitch: 21.174 },
  title: {
    style: { font: "title", size: 42, weight: 600, fill: COLORS.ink } satisfies TextStyle,
    x: 262,
    /** Grid line of the first baseline; each title line takes `lineCells` cells. */
    firstLine: 3,
    lineCells: 2,
    lineHeight: 42.35,
    maxWidth: 375,
    maxLines: 3,
    minSize: 30,
  },
  process: {
    style: { font: "body", size: 28.5, letterSpacing: 2, fill: COLORS.ink } satisfies TextStyle,
    x: 263,
    /** Cells from the last title baseline to the first process baseline. */
    gapCells: 2,
    lineCells: 1,
    lineHeight: 21.17,
    maxWidth: 370,
    maxLines: 2,
    minSize: 20,
  },
  method: {
    style: { font: "body", size: 28.5, letterSpacing: 2, fill: COLORS.ink } satisfies TextStyle,
    x: 263,
    /** Cells from the last process baseline (or title, if no process) to the method baseline. */
    gapCells: 2,
    lineCells: 1,
    lineHeight: 21.17,
    maxWidth: 370,
    maxLines: 2,
    minSize: 20,
  },
  photo: { x: 670.314, y: 132.944, width: 188.305, height: 157.133 },
  /** The ink of the date ends exactly at the photo's right edge (photo.x + photo.width). */
  date: {
    style: { font: "date", size: 21.25, weight: 200, italic: true, fill: COLORS.ink, opacity: 0.75 } satisfies TextStyle,
    right: 670.314 + 188.305,
    baseline: 315,
  },
  scales: {
    style: { font: "mono", size: 29, letterSpacing: 1.6, fill: COLORS.accent } satisfies TextStyle,
    centerX: 526,
    /** Vertical centers of the Кислотность / Горечь / Плотность cells. */
    centerY: [412.5, 454.5, 496.5],
  },
  location: {
    style: { font: "body", size: 24, fill: COLORS.accent } satisfies TextStyle,
    x: 671,
    capTop: 452,
    lineHeight: 26,
    maxWidth: 188,
    maxLines: 2,
    minSize: 19,
    /** If two lines don't fit even at minSize, allow a third line with a smaller font. */
    overflow: { maxLines: 3, startSize: 19, minSize: 15 },
  },
};

export const BACK = {
  radar: {
    geometry: { cx: 618.04, cy: 244.17, minRadius: 13.79, maxRadius: 137.95, levels: 5 } satisfies RadarGeometry,
    style: { fill: COLORS.accent, stroke: COLORS.ink, strokeWidth: 1, centerFill: COLORS.center } satisfies RadarStyle,
  },
  labels: {
    style: { font: "label", size: 22, fill: COLORS.ink } satisfies TextStyle,
    /** Same order as FLAVORS; x is the anchor edge, capTop the top of capital letters. */
    positions: [
      { x: 683.2, capTop: 84.2, anchor: "start" },
      { x: 771.5, capTop: 172.4, anchor: "start" },
      { x: 770.8, capTop: 298.0, anchor: "start" },
      { x: 682.5, capTop: 386.3, anchor: "start" },
      { x: 554.2, capTop: 386.3, anchor: "end" },
      { x: 465.3, capTop: 298.0, anchor: "end" },
      { x: 465.9, capTop: 172.4, anchor: "end" },
      { x: 554.2, capTop: 84.2, anchor: "end" },
    ] as const,
  },
  total: {
    style: { font: "mono", size: 29, letterSpacing: 1.6, fill: COLORS.paper } satisfies TextStyle,
    centerX: 488.5,
    centerY: 517.5,
  },
};
