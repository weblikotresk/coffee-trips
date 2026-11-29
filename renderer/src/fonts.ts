import fs from "node:fs";
import path from "node:path";
import opentype from "opentype.js";

const FONT_DIR = path.join(process.cwd(), "fonts");

// Static text (header, side words, cell labels) is already outlined in template/*.svg;
// only the fonts for dynamic fields are needed here. Vollkorn-*.ttf are static instances of
// Vollkorn-VariableFont_wght.ttf (resvg ignores variation axes):
//   python -m fontTools.varLib.instancer Vollkorn-VariableFont_wght.ttf wght=600 -o Vollkorn-600.ttf
export const FONT_FILES = {
  title: "Vollkorn-600.ttf",
  mono: "cmuntt.ttf",
  date: "cmunbto.ttf",
  body: "cmunorm.ttf",
  label: "Vollkorn-400.ttf",
} as const;

export type FontKey = keyof typeof FONT_FILES;

// Font family names as resvg sees them (name table).
export const FONT_FAMILY: Record<FontKey, string> = {
  title: "'Vollkorn'",
  mono: "'CMU Typewriter Text'",
  date: "'CMU Typewriter Text'",
  body: "'CMU Concrete'",
  label: "'Vollkorn'",
};

export const fontPaths = Object.values(FONT_FILES).map((f) => path.join(FONT_DIR, f));

const cache = new Map<FontKey, opentype.Font>();

export function getFont(key: FontKey): opentype.Font {
  let font = cache.get(key);
  if (!font) {
    const buf = fs.readFileSync(path.join(FONT_DIR, FONT_FILES[key]));
    font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
    cache.set(key, font);
  }
  return font;
}
