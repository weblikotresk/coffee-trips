// Geometry ported from src/app/components/RadarChart.tsx (pure SVG string, no React).

export const FLAVORS = [
  { key: "flowers", label: "Цветы" },
  { key: "citrus", label: "Цитрусы" },
  { key: "berries", label: "Ягоды" },
  { key: "fruits", label: "Фрукты" },
  { key: "fermentation", label: "Ферментация / Алкоголь" },
  { key: "spices", label: "Пряности" },
  { key: "nuts", label: "Орехи / Шоколад" },
  { key: "sweetness", label: "Сладость" },
] as const;

export type FlavorKey = (typeof FLAVORS)[number]["key"];

export interface RadarGeometry {
  cx: number;
  cy: number;
  minRadius: number;
  maxRadius: number;
  levels: number;
}

const f = (n: number) => n.toFixed(2);

function segmentPath(g: RadarGeometry, count: number, categoryIndex: number, level: number): string {
  const step = (2 * Math.PI) / count;
  const start = categoryIndex * step - Math.PI / 2;
  const end = (categoryIndex + 1) * step - Math.PI / 2;
  const ring = (g.maxRadius - g.minRadius) / g.levels;
  const r0 = g.minRadius + ring * (level - 1);
  const r1 = g.minRadius + ring * level;
  const p = (r: number, a: number) => `${f(g.cx + r * Math.cos(a))} ${f(g.cy + r * Math.sin(a))}`;
  return `M ${p(r0, start)} L ${p(r1, start)} A ${f(r1)} ${f(r1)} 0 0 1 ${p(r1, end)} L ${p(r0, end)} A ${f(r0)} ${f(r0)} 0 0 0 ${p(r0, start)} Z`;
}

export interface RadarStyle {
  fill: string;
  stroke: string;
  strokeWidth: number;
  centerFill: string;
}

/** values[i] in 0..levels fills rings 1..values[i] of axis i. */
export function radarSvg(values: number[], g: RadarGeometry, s: RadarStyle): string {
  const count = values.length;
  const step = (2 * Math.PI) / count;
  const out: string[] = [];

  values.forEach((v, i) => {
    for (let level = 1; level <= v; level++) {
      out.push(`<path d="${segmentPath(g, count, i, level)}" fill="${s.fill}"/>`);
    }
  });

  for (let i = 1; i <= g.levels; i++) {
    const r = g.minRadius + ((g.maxRadius - g.minRadius) / g.levels) * i;
    out.push(`<circle cx="${f(g.cx)}" cy="${f(g.cy)}" r="${f(r)}" fill="none" stroke="${s.stroke}" stroke-width="${s.strokeWidth}"/>`);
  }

  for (let i = 0; i < count; i++) {
    const a = i * step - Math.PI / 2;
    out.push(
      `<line x1="${f(g.cx)}" y1="${f(g.cy)}" x2="${f(g.cx + g.maxRadius * Math.cos(a))}" y2="${f(g.cy + g.maxRadius * Math.sin(a))}" stroke="${s.stroke}" stroke-width="${s.strokeWidth}"/>`,
    );
  }

  out.push(
    `<circle cx="${f(g.cx)}" cy="${f(g.cy)}" r="${f(g.minRadius)}" fill="${s.centerFill}" stroke="${s.stroke}" stroke-width="${s.strokeWidth}"/>`,
  );
  return out.join("\n");
}
