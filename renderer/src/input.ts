import { FLAVORS, type FlavorKey } from "./radar.js";

export interface CardInput {
  /** Card title; newlines start new lines (max 3 on the card). */
  title: string;
  process?: string;
  method?: string;
  /** DD/MM/YYYY, YYYY-MM-DD or DD.MM.YYYY; empty means today. */
  date?: string;
  acidity: number;
  bitterness: number;
  body: number;
  location?: string;
  /** 0..5 per axis, keyed by FlavorKey or as an array in FLAVORS order. */
  flavors: Partial<Record<FlavorKey, number>> | number[];
  /** 0..10; rounded to one decimal (6.7, 8.5, 10). */
  total: number;
  /** Base64 image (JPEG/PNG/HEIC…), with or without a data: prefix. */
  photo?: string;
}

export interface Card {
  title: string;
  process: string;
  method: string;
  date: string;
  scales: [number, number, number];
  location: string;
  flavors: number[];
  total: number;
  photo?: Buffer;
}

export class ValidationError extends Error {}

/** step = 0 accepts any value in range. */
function num(value: unknown, name: string, min: number, max: number, step = 1): number {
  const n = typeof value === "string" ? Number(value.replace(",", ".").trim()) : Number(value);
  if (value === undefined || value === null || value === "" || !Number.isFinite(n)) {
    throw new ValidationError(`${name}: ожидается число от ${min} до ${max}`);
  }
  if (n < min || n > max) throw new ValidationError(`${name}: ${n} вне диапазона ${min}–${max}`);
  if (step && Math.abs(n / step - Math.round(n / step)) > 1e-9) throw new ValidationError(`${name}: шаг ${step}`);
  return n;
}

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value).trim();
}

const pad = (n: number) => String(n).padStart(2, "0");

export function formatDate(value: string | undefined, now = new Date()): string {
  const s = str(value);
  if (!s) return `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()}`;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${pad(+m[3])}/${pad(+m[2])}/${m[1]}`;
  m = s.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/);
  if (m) return `${pad(+m[1])}/${pad(+m[2])}/${m[3]}`;
  throw new ValidationError(`date: не понимаю формат «${s}»`);
}

export function parseCard(raw: unknown): Card {
  if (!raw || typeof raw !== "object") throw new ValidationError("ожидается JSON-объект");
  const r = raw as Record<string, unknown>;

  const title = str(r.title);
  if (!title) throw new ValidationError("title: обязательное поле");

  const rawFlavors = r.flavors ?? {};
  const flavors = FLAVORS.map(({ key, label }, i) => {
    const v = Array.isArray(rawFlavors) ? rawFlavors[i] : (rawFlavors as Record<string, unknown>)[key];
    return v === undefined || v === "" ? 0 : num(v, `flavors.${key} (${label})`, 0, 5);
  });

  let photo: Buffer | undefined;
  const rawPhoto = str(r.photo);
  if (rawPhoto) {
    photo = Buffer.from(rawPhoto.replace(/^data:[^;]+;base64,/, ""), "base64");
    if (photo.length === 0) throw new ValidationError("photo: пустой или некорректный base64");
  }

  return {
    title,
    process: str(r.process),
    method: str(r.method),
    date: formatDate(r.date as string | undefined),
    scales: [
      num(r.acidity, "acidity (Кислотность)", 0, 9),
      num(r.bitterness, "bitterness (Горечь)", 0, 9),
      num(r.body, "body (Плотность)", 0, 9),
    ],
    location: str(r.location),
    flavors,
    total: Math.round(num(r.total, "total (Итоговая оценка)", 0, 10, 0) * 10) / 10,
    photo,
  };
}
