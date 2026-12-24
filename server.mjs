// node server.mjs [port] : the whole site on a plain Node server (own hosting, or tests), with the same rules as vercel.json.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
const here = path.dirname(new URL(import.meta.url).pathname), pub = path.join(here, "public"), V = JSON.parse(fs.readFileSync(path.join(here, "vercel.json"), "utf8"));
const TYPE = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".mp3": "audio/mpeg", ".txt": "text/plain; charset=utf-8" };
const files = new Map(); (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.name[0] === "_") continue; const p = path.join(d, e.name); e.isDirectory() ? walk(p) : files.set("/" + path.relative(pub, p).split(path.sep).join("/"), p); } })(pub);
const rules = V.headers.map((h) => [new RegExp("^" + h.source + "$"), h.headers]), moves = new Map(V.redirects.map((r) => [r.source, r.destination])), behind = process.env.BEHIND_PROXY === "1";
if (!process.env.VERCEL) process.env.ZRK_DATA ||= path.join(here, "compteurs.json"); // the counters of this server, next to it and never served
const { GET } = await import(path.join(here, "api/n.js"));
export const server = http.createServer(async (q, r) => {
  try {
    const u = (q.url || "/").split("?")[0], put = (l) => { for (const { key, value } of l) r.setHeader(key, value); };
    if (u === "/n") {
      const h = new Headers(); for (const [k, v] of Object.entries(q.headers)) if (!/^x-(vercel|real|forwarded)/.test(k) || (behind && k !== "x-vercel-forwarded-for")) h.set(k, Array.isArray(v) ? v.join(", ") : v);
      if (!behind) h.set("x-real-ip", q.socket.remoteAddress || ""); if (process.env.TEST_COUNTRY) h.set("x-vercel-ip-country", process.env.TEST_COUNTRY); if (process.env.TEST_IP === "1" && q.headers["x-test-ip"]) h.set("x-real-ip", q.headers["x-test-ip"]);
      const a = await GET(new Request("http://" + (q.headers.host || "x") + q.url, { method: q.method, headers: h, body: /^(GET|HEAD)$/.test(q.method) ? undefined : q, duplex: "half" }));
      r.statusCode = a.status; a.headers.forEach((v, k) => k !== "set-cookie" && r.setHeader(k, v)); const two = a.headers.getSetCookie(); if (two.length) r.setHeader("set-cookie", two); return r.end(q.method === "HEAD" ? undefined : Buffer.from(await a.arrayBuffer()));
    }
    for (const [e, l] of rules) if (e.test(u)) put(l);
    if (moves.has(u)) { r.statusCode = 307; r.setHeader("Location", moves.get(u)); return r.end(); }
    const f = files.get(u === "/" ? "/index.html" : u === "/en" ? "/en.html" : u), hide = /^\/(index|en|404)\.html$/.test(u) || u === "/404";
    if (!/^(GET|HEAD)$/.test(q.method)) { r.statusCode = 405; return r.end(); }
    r.statusCode = f && !hide ? 200 : 404; const p = f && !hide ? f : path.join(pub, "404.html");
    r.setHeader("Content-Type", TYPE[path.extname(p)] || "application/octet-stream"); if (!u.startsWith("/a/")) r.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
    r.end(q.method === "HEAD" ? undefined : fs.readFileSync(p));
  } catch { r.statusCode = 400; r.end(); }
});
server.headersTimeout = 10000; server.requestTimeout = 15000; server.maxHeadersCount = 60;
server.listen(+(process.argv[2] || process.env.PORT || process.env.SERVER_PORT || 3000), () => console.log("ready"));
