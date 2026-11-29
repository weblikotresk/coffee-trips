// Render samples/*.json (or the files given as args) into out/<name>-front.png / -back.png.
import fs from "node:fs";
import path from "node:path";
import { renderCard } from "../src/render.js";

const files = process.argv.slice(2).length
  ? process.argv.slice(2)
  : fs.readdirSync("samples").filter((f) => f.endsWith(".json")).map((f) => path.join("samples", f));

fs.mkdirSync("out", { recursive: true });

for (const file of files) {
  const input = JSON.parse(fs.readFileSync(file, "utf8"));
  if (input.photoFile) {
    input.photo = fs.readFileSync(path.join(path.dirname(file), input.photoFile)).toString("base64");
  }
  const name = path.basename(file, ".json");
  const started = Date.now();
  const card = await renderCard(input);
  fs.writeFileSync(`out/${name}-front.png`, card.front);
  fs.writeFileSync(`out/${name}-back.png`, card.back);
  fs.writeFileSync(`out/${name}-front.svg`, card.frontSvg);
  fs.writeFileSync(`out/${name}-back.svg`, card.backSvg);
  console.log(`${name}: ${Date.now() - started} ms → out/${name}-front.png, out/${name}-back.png`);
}
