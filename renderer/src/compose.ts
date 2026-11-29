import fs from "node:fs";
import path from "node:path";
import type { Card } from "./input.js";
import { BACK, FRONT } from "./layout.js";
import { FLAVORS, radarSvg } from "./radar.js";
import { fit, inkExtents, inkRight, textSvg, type TextStyle } from "./text.js";

const TEMPLATE_DIR = path.join(process.cwd(), "template");
const templates = new Map<string, string>();

function template(name: "front" | "back"): string {
  let svg = templates.get(name);
  if (!svg) {
    svg = fs.readFileSync(path.join(TEMPLATE_DIR, `${name}.svg`), "utf8");
    templates.set(name, svg);
  }
  return svg;
}

function withOverlay(svg: string, overlay: string): string {
  const end = svg.lastIndexOf("</svg>");
  return `${svg.slice(0, end)}<g id="card-data">\n${overlay}\n</g>\n</svg>\n`;
}

/** Baseline that vertically centers the ink of `text` on centerY. */
function centeredBaseline(text: string, style: TextStyle, centerY: number): number {
  const { top, bottom } = inkExtents(text, style);
  return centerY - (top + bottom) / 2;
}

/** Baseline whose capital letters start at capTop. */
function capBaseline(style: TextStyle, capTop: number): number {
  return capTop - inkExtents("Н", style).top;
}

export function composeFront(card: Card, photoDataUri?: string): string {
  const parts: string[] = [];
  const g = FRONT.grid;
  const gridY = (line: number) => g.origin + line * g.pitch;
  const t = FRONT.title;

  // Title, process and method are laid out in grid lines so every baseline sits on the paper's ruling.
  const title = fit(card.title, t.style, t);
  parts.push(textSvg(title.lines, title.style, t.x, gridY(t.firstLine), t.lineCells * g.pitch));
  let lastLine = t.firstLine + (title.lines.length - 1) * t.lineCells;

  // Process and method share one font size so the two lines look like a pair.
  const p = FRONT.process;
  const m = FRONT.method;
  const sharedSize = Math.min(
    card.process ? fit(card.process, p.style, p).style.size : p.style.size,
    card.method ? fit(card.method, m.style, m).style.size : m.style.size,
  );

  if (card.process) {
    const proc = fit(card.process, p.style, { ...p, startSize: sharedSize });
    const first = lastLine + p.gapCells;
    parts.push(textSvg(proc.lines, proc.style, p.x, gridY(first), p.lineCells * g.pitch));
    lastLine = first + (proc.lines.length - 1) * p.lineCells;
  }

  if (card.method) {
    const meth = fit(card.method, m.style, { ...m, startSize: sharedSize });
    const first = lastLine + (card.process ? m.gapCells : p.gapCells);
    parts.push(textSvg(meth.lines, meth.style, m.x, gridY(first), m.lineCells * g.pitch));
  }

  if (photoDataUri) {
    const ph = FRONT.photo;
    parts.push(
      `<clipPath id="card-photo-clip"><rect x="${ph.x}" y="${ph.y}" width="${ph.width}" height="${ph.height}"/></clipPath>`,
      `<image x="${ph.x}" y="${ph.y}" width="${ph.width}" height="${ph.height}" preserveAspectRatio="xMidYMid slice" clip-path="url(#card-photo-clip)" href="${photoDataUri}"/>`,
    );
  }

  const d = FRONT.date;
  parts.push(textSvg([card.date], d.style, d.right - inkRight(card.date, d.style), d.baseline, 0));

  const sc = FRONT.scales;
  card.scales.forEach((value, i) => {
    const text = `${value}/9`;
    parts.push(textSvg([text], sc.style, sc.centerX, centeredBaseline(text, sc.style, sc.centerY[i]), 0, "middle"));
  });

  if (card.location) {
    const l = FRONT.location;
    let loc = fit(card.location, l.style, l);
    if (!loc.complete) loc = fit(card.location, l.style, { ...l, ...l.overflow });
    parts.push(textSvg(loc.lines, loc.style, l.x, capBaseline(loc.style, l.capTop), loc.lineHeight));
  }

  return withOverlay(template("front"), parts.join("\n"));
}

export function composeBack(card: Card): string {
  const parts: string[] = [radarSvg(card.flavors, BACK.radar.geometry, BACK.radar.style)];

  const lb = BACK.labels;
  FLAVORS.forEach(({ label }, i) => {
    const pos = lb.positions[i];
    parts.push(textSvg([label], lb.style, pos.x, capBaseline(lb.style, pos.capTop), 0, pos.anchor));
  });

  const tot = BACK.total;
  const text = `${card.total}/10`;
  parts.push(textSvg([text], tot.style, tot.centerX, centeredBaseline(text, tot.style, tot.centerY), 0, "middle"));

  return withOverlay(template("back"), parts.join("\n"));
}
