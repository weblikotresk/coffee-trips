import { FONT_FAMILY, getFont, type FontKey } from "./fonts.js";

export interface TextStyle {
  font: FontKey;
  size: number;
  letterSpacing?: number;
  fill: string;
  opacity?: number;
  weight?: number;
  italic?: boolean;
}

export function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Advance width of a single line, matching how resvg lays it out (kerning + letter-spacing). */
export function measure(text: string, style: Pick<TextStyle, "font" | "size" | "letterSpacing">): number {
  const font = getFont(style.font);
  const glyphs = font.stringToGlyphs(text);
  const scale = style.size / font.unitsPerEm;
  const ls = style.letterSpacing ?? 0;
  let w = 0;
  glyphs.forEach((g, i) => {
    w += (g.advanceWidth ?? 0) * scale;
    if (i < glyphs.length - 1) w += font.getKerningValue(g, glyphs[i + 1]) * scale + ls;
  });
  return w;
}

/** Vertical ink extents of a string relative to the baseline (top is negative). */
export function inkExtents(text: string, style: Pick<TextStyle, "font" | "size">): { top: number; bottom: number } {
  const font = getFont(style.font);
  const bb = font.getPath(text, 0, 0, style.size).getBoundingBox();
  return { top: bb.y1, bottom: bb.y2 };
}

/** Right edge of the ink of a single line drawn from x = 0 (italic overhang included). */
export function inkRight(text: string, style: Pick<TextStyle, "font" | "size" | "letterSpacing">): number {
  const font = getFont(style.font);
  const ls = style.letterSpacing ?? 0;
  return font.getPath(text, 0, 0, style.size, { letterSpacing: ls / style.size }).getBoundingBox().x2;
}

/** Greedy word wrap of one paragraph. Words longer than maxWidth are split by characters. */
function wrapParagraph(text: string, style: TextStyle, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (measure(candidate, style) <= maxWidth) {
      line = candidate;
      continue;
    }
    if (line) lines.push(line);
    line = word;
    while (measure(line, style) > maxWidth && line.length > 1) {
      let cut = line.length - 1;
      while (cut > 1 && measure(line.slice(0, cut), style) > maxWidth) cut--;
      lines.push(line.slice(0, cut));
      line = line.slice(cut);
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Explicit newlines start new lines; each paragraph is wrapped to maxWidth. */
export function wrap(text: string, style: TextStyle, maxWidth: number): string[] {
  return text
    .split(/\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .flatMap((p) => wrapParagraph(p, style, maxWidth));
}

function ellipsize(line: string, style: TextStyle, maxWidth: number): string {
  let s = line;
  while (s.length > 1 && measure(`${s}…`, style) > maxWidth) s = s.slice(0, -1);
  return `${s.trimEnd()}…`;
}

export interface FitOptions {
  maxWidth: number;
  maxLines: number;
  /** Line height at the base font size; scaled together with the font. */
  lineHeight: number;
  /** Smallest font size to shrink to before truncating. */
  minSize?: number;
  /** Font size to start from (defaults to style.size). */
  startSize?: number;
}

export interface Fitted {
  lines: string[];
  style: TextStyle;
  lineHeight: number;
  /** false when the text had to be truncated with an ellipsis. */
  complete: boolean;
}

/** Wrap text, shrinking the font if needed; truncate with an ellipsis as a last resort. */
export function fit(text: string, style: TextStyle, opts: FitOptions): Fitted {
  const start = opts.startSize ?? style.size;
  const minSize = Math.min(opts.minSize ?? start, start);
  const at = (size: number) => ({
    style: { ...style, size },
    lineHeight: (opts.lineHeight * size) / style.size,
  });
  for (let size = start; size >= minSize; size -= 1) {
    const s = at(size);
    const lines = wrap(text, s.style, opts.maxWidth);
    if (lines.length <= opts.maxLines) return { lines, ...s, complete: true };
  }
  const s = at(minSize);
  const lines = wrap(text, s.style, opts.maxWidth).slice(0, opts.maxLines);
  lines[lines.length - 1] = ellipsize(lines[lines.length - 1], s.style, opts.maxWidth);
  return { lines, ...s, complete: false };
}

export function textSvg(
  lines: string[],
  style: TextStyle,
  x: number,
  baseline: number,
  lineHeight: number,
  anchor: "start" | "middle" | "end" = "start",
): string {
  const attrs = [
    `font-family="${FONT_FAMILY[style.font]}"`,
    `font-size="${style.size}"`,
    style.weight ? `font-weight="${style.weight}"` : "",
    style.italic ? `font-style="italic"` : "",
    style.letterSpacing ? `letter-spacing="${style.letterSpacing}"` : "",
    `fill="${style.fill}"`,
    style.opacity !== undefined ? `fill-opacity="${style.opacity}"` : "",
    `text-anchor="${anchor}"`,
  ]
    .filter(Boolean)
    .join(" ");
  const tspans = lines
    .map((l, i) => `<tspan x="${x}" y="${(baseline + i * lineHeight).toFixed(2)}">${escapeXml(l)}</tspan>`)
    .join("");
  return `<text ${attrs}>${tspans}</text>`;
}
