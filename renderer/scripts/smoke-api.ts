// Calls api/render.ts with fake req/res objects: auth, validation and success paths.
import fs from "node:fs";
import handler from "../api/render.js";

process.env.RENDER_SECRET = "test-secret";
const sample = JSON.parse(fs.readFileSync("samples/vortex.json", "utf8"));
sample.photo = fs.readFileSync("samples/vortex.jpg").toString("base64");

async function call(method: string, headers: Record<string, string>, body: unknown) {
  let status = 0;
  let payload: any;
  const res: any = {
    setHeader() {},
    status(code: number) { status = code; return res; },
    json(data: unknown) { payload = data; return res; },
  };
  await handler({ method, headers, body } as any, res);
  return { status, payload };
}

const cases: [string, Promise<{ status: number; payload: any }>, number][] = [
  ["GET", call("GET", {}, null), 405],
  ["no secret", call("POST", {}, sample), 401],
  ["wrong secret", call("POST", { "x-secret": "nope" }, sample), 401],
  ["bad scale", call("POST", { "x-secret": "test-secret" }, { ...sample, acidity: 12 }), 400],
  ["no title", call("POST", { "x-secret": "test-secret" }, { ...sample, title: " " }), 400],
  ["bad photo", call("POST", { "x-secret": "test-secret" }, { ...sample, photo: "aGVsbG8=" }), 400],
  ["string body", call("POST", { "x-secret": "test-secret" }, JSON.stringify({ ...sample, total: "7,5" })), 200],
  ["ok", call("POST", { "x-secret": "test-secret" }, sample), 200],
];

let failed = 0;
for (const [name, p, expected] of cases) {
  const { status, payload } = await p;
  const ok = status === expected && (status !== 200 || (payload.front?.length > 1000 && payload.back?.length > 1000));
  if (!ok) failed++;
  const detail = status === 200 ? `front ${Math.round(payload.front.length * 0.75 / 1024)} KB` : payload?.error;
  console.log(`${ok ? "PASS" : "FAIL"} ${name}: ${status} (${detail})`);
}
process.exit(failed ? 1 : 0);
