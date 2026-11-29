import type { VercelRequest, VercelResponse } from "@vercel/node";
import { timingSafeEqual } from "node:crypto";
import { ValidationError } from "../src/input.js";
import { renderCard } from "../src/render.js";

function secretOk(given: unknown): boolean {
  const expected = process.env.RENDER_SECRET?.trim();
  if (!expected || typeof given !== "string") return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "POST only" });
  }
  if (!secretOk(req.headers["x-secret"])) {
    return res.status(401).json({ error: "bad secret" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
    const card = await renderCard(body);
    return res.status(200).json({
      front: card.front.toString("base64"),
      back: card.back.toString("base64"),
    });
  } catch (e) {
    if (e instanceof ValidationError || e instanceof SyntaxError) {
      return res.status(400).json({ error: e.message });
    }
    console.error(e);
    return res.status(500).json({ error: "render failed" });
  }
}
