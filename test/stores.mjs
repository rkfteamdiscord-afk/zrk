// node test/stores.mjs : the counters with a real Redis (through a small stand-in for its web address) and with a stand-in for Abacus.
import { spawn } from "node:child_process";
import { randomBytes, scryptSync } from "node:crypto";
import http from "node:http";
import net from "node:net";
import path from "node:path";

const here = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const CODE = "25122026", KEY = randomBytes(32);
const SECRET = KEY.toString("hex") + scryptSync(CODE, KEY, 32, { N: 32768, r: 8, p: 1, maxmem: 96 << 20 }).toString("hex");
const kids = [];
const later = (ms) => new Promise((ok) => setTimeout(ok, ms));
let bad = 0;
const ok = (name, x, more = "") => { if (!x) bad++; console.log(x ? "ok " : "NON", name, x ? "" : more); };

/* a real Redis, spoken to in its own words */
kids.push(spawn("redis-server", ["--port", "8879", "--save", "", "--appendonly", "no", "--bind", "127.0.0.1"], { stdio: "ignore" }));
await later(600);

/** One answer of Redis read from a buffer: [value, next position], or null while it is not whole. */
function read(b, i) {
  const e = b.indexOf("\r\n", i);
  if (e < 0) return null;
  const type = String.fromCharCode(b[i]), line = b.toString("utf8", i + 1, e), next = e + 2;
  if (type === "+") return [line, next];
  if (type === "-") return [{ error: line }, next];
  if (type === ":") return [Number(line), next];
  if (type === "$") {
    if (line === "-1") return [null, next];
    const end = next + Number(line);
    return b.length < end + 2 ? null : [b.toString("utf8", next, end), end + 2];
  }
  const list = [];
  let p = next;
  for (let k = 0; k < Number(line); k++) { const r = read(b, p); if (!r) return null; list.push(r[0]); p = r[1]; }
  return [list, p];
}
const talk = (cmd) => new Promise((done, no) => {
  const s = net.connect(8879, "127.0.0.1");
  let b = Buffer.alloc(0);
  s.on("data", (x) => { b = Buffer.concat([b, x]); const r = read(b, 0); if (r) { s.end(); done(r[0]); } });
  s.on("error", no);
  s.write("*" + cmd.length + "\r\n" + cmd.map((c) => "$" + Buffer.byteLength(String(c)) + "\r\n" + c + "\r\n").join(""));
});
const redisWeb = http.createServer(async (q, r) => {
  let t = "";
  for await (const x of q) t += x;
  if (q.headers.authorization !== "Bearer tok" || q.url !== "/pipeline") { r.writeHead(401); return r.end("{}"); }
  const out = [];
  for (const c of JSON.parse(t)) { const a = await talk(c); out.push(a?.error ? { error: a.error } : { result: a }); }
  r.end(JSON.stringify(out));
}).listen(8878);

/* Abacus: counters by name, thirty requests each three seconds */
const names = new Map();
let hits = [], limited = 0;
const abacusWeb = http.createServer((q, r) => {
  const t = Date.now();
  hits = hits.filter((x) => t - x < 3000);
  if (hits.length >= 30) { limited++; r.writeHead(429); return r.end("{}"); }
  hits.push(t);
  const [, verb, a, b] = q.url.split("/"), k = a + "/" + b;
  if (verb === "hit") names.set(k, (names.get(k) || 0) + 1);
  if (!names.has(k)) { r.writeHead(404); return r.end('{"error":"Key not found"}'); }
  r.end(JSON.stringify({ value: names.get(k) }));
}).listen(8877);

const site = async (port, env) => {
  const p = spawn("node", ["server.mjs", String(port)], { cwd: here, env: { PATH: process.env.PATH, TEST_IP: "1", TEST_COUNTRY: "FR", VERCEL: "1", ZRK_SECRET: SECRET, ...env } });
  kids.push(p);
  await new Promise((done) => p.stdout.once("data", done));
};
const ask = (port, method, url, h = {}, body = "") => new Promise((done, no) => {
  const headers = { host: "localhost:" + port, origin: "http://localhost:" + port, "sec-fetch-site": "same-origin", "x-test-ip": "10.1.1.1", "user-agent": "Mozilla/5.0 (Windows NT 10.0) Chrome/146.0.0.0 Safari/537.36", ...h };
  if (body) headers["content-length"] = Buffer.byteLength(body);
  const r = http.request({ host: "127.0.0.1", port, method, path: url, headers }, (a) => { let t = ""; a.on("data", (x) => (t += x)); a.on("end", () => done({ s: a.statusCode, h: a.headers, t })); });
  r.on("error", no);
  r.end(body);
});
const nav = { "sec-fetch-mode": "navigate", "sec-fetch-dest": "document", "sec-fetch-user": "?1", "content-type": "application/x-www-form-urlencoded" };
const say = (port, o) => ask(port, "POST", "/n", { "content-type": "text/plain" }, JSON.stringify(o));
const row = (l, n) => l.find((x) => x[0] === n)?.[1] || 0;

async function round(name, port, env, gap) {
  await site(port, env);
  const t = Date.now();
  for (const o of [{ e: "v", r: "www.tiktok.com", o: 0 }, { e: "v", o: 1 }, { e: "f" }, { e: "d", f: "windows", k: 1 }, { e: "d", f: "windows", k: 0 }, { e: "c" }]) { await say(port, o); if (gap) await later(gap); }
  if (gap) await later(3100);
  const door = await ask(port, "POST", "/n", nav, "x=300&y=28"), k = /name="k" value="([^"]+)"/.exec(door.t)?.[1];
  ok(name + ": the door opens", !!k, door.s + door.t.slice(0, 80));
  if (gap) await later(gap);
  const inn = await ask(port, "POST", "/n", nav, new URLSearchParams({ c: CODE, k }).toString()), c = String(inn.h["set-cookie"] || "").split(";")[0];
  ok(name + ": the code opens the panel", inn.s === 303 && c.startsWith("__Host-z="), String(inn.s));
  if (gap) await later(3100);
  let d;
  for (let i = 0; i < 6; i++) { d = JSON.parse((await ask(port, "GET", "/n?d", { cookie: c })).t); if (!gap || !d.late) break; await later(3100); }
  ok(name + ": two visits today, this month and in all", d.sum[0] === 2 && d.sum[3] === 2 && d.sum[5] === 2, JSON.stringify(d.sum));
  ok(name + ": country, device and source", row(d.countries, "FR") === 2 && row(d.sources, "tiktok") === 1, JSON.stringify([d.countries, d.sources]));
  ok(name + ": two downloads", row(d.dl, "windows") === 2, JSON.stringify(d.dl));
  console.log("   " + Math.round((Date.now() - t) / 100) / 10 + " s", JSON.stringify(d).slice(0, 460));
}

try {
  await Promise.all([
    round("Redis", 8876, { KV_REST_API_URL: "http://127.0.0.1:8878", KV_REST_API_TOKEN: "tok" }, 0),
    round("Abacus", 8875, { ABACUS_BASE: "http://127.0.0.1:8877" }, 900),
  ]);
  const keys = await talk(["KEYS", "*"]), lives = [];
  for (const k of keys) lives.push([k, await talk(["TTL", k])]);
  ok("Redis: what counts tries and live visits erases itself, the totals stay", lives.every(([k, x]) => (/^z:(h:|l:)/.test(k) ? x > 0 : x === -1)), JSON.stringify(lives));
  ok("Redis: no address of a visitor in the names", !keys.some((k) => k.includes("10.1.1.1")));
  ok("Abacus: names nobody can guess, no plain word", [...names.keys()].every((k) => /^[0-9a-zA-Z_-]+\/[0-9a-zA-Z_-]+$/.test(k) && !/zrk|visit|windows/i.test(k)), [...names.keys()].slice(0, 2).join());
  console.log("   Abacus refused", limited, "requests");
} catch (e) { bad++; console.log("STOP", e); } finally { kids.forEach((p) => p.kill()); redisWeb.close(); abacusWeb.close(); }
process.exit(bad ? 1 : 0);
