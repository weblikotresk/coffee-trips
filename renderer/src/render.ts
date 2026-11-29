import { Resvg } from "@resvg/resvg-js";
import sharp from "sharp";
import { composeBack, composeFront } from "./compose.js";
import { fontPaths } from "./fonts.js";
import { parseCard, ValidationError } from "./input.js";
import { CARD, FRONT } from "./layout.js";

/** Fix phone EXIF rotation and shrink to what the card at CARD.scale actually needs. */
async function preparePhoto(photo: Buffer): Promise<string> {
  const { width, height } = FRONT.photo;
  let jpeg: Buffer;
  try {
    jpeg = await sharp(photo)
      .rotate()
      .resize(Math.round(width * CARD.scale * 1.5), Math.round(height * CARD.scale * 1.5), { fit: "cover" })
      .jpeg({ quality: 88 })
      .toBuffer();
  } catch (e) {
    throw new ValidationError(`photo: не удалось прочитать изображение (${(e as Error).message})`);
  }
  return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
}

function rasterize(svg: string): Buffer {
  const resvg = new Resvg(svg, {
    fitTo: { mode: "zoom", value: CARD.scale },
    font: { fontFiles: fontPaths, loadSystemFonts: false, defaultFontFamily: "CMU Typewriter Text" },
  });
  return resvg.render().asPng();
}

export interface RenderedCard {
  front: Buffer;
  back: Buffer;
  frontSvg: string;
  backSvg: string;
}

export async function renderCard(raw: unknown): Promise<RenderedCard> {
  const card = parseCard(raw);
  const photo = card.photo ? await preparePhoto(card.photo) : undefined;
  const frontSvg = composeFront(card, photo);
  const backSvg = composeBack(card);
  return { front: rasterize(frontSvg), back: rasterize(backSvg), frontSvg, backSvg };
}
