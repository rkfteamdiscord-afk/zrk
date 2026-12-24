// The only address with code behind it. Everybody gets the same answers; what is private never leaves before the right code is given.
import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { BlockList, isIP } from "node:net";
import { RULES } from "./headers.mjs";
import { COUNTRIES, abacus, memory, redis } from "./store.mjs";
import panelHtml from "./panel.html.txt";
import panelCss from "./panel.css";
import panelJs from "./panel.js.txt";
/* global LOST, VERSION, FONT, FONTX, LOGO */

const PLACE = [274, 320, 4, 52]; // the part of the picture that answers
const DAYS = 7, TRIES = 5, WINDOW = 900, ALL_TRIES = 30, DAY_TRIES = 120;
const FILES = ["windows", "mac", "linux", "deb", "rpm"];
/** Cloudflare may stand in front of the site (cloudflare.com/ips): the visitor is then the one it names, and it is believed
    only when the call does come from one of its own addresses. */
const CLOUD = new BlockList();
for (const r of "173.245.48.0/20 103.21.244.0/22 103.22.200.0/22 103.31.4.0/22 141.101.64.0/18 108.162.192.0/18 190.93.240.0/20 188.114.96.0/20 197.234.240.0/22 198.41.128.0/17 162.158.0.0/15 104.16.0.0/13 104.24.0.0/14 172.64.0.0/13 131.0.72.0/22 2400:cb00::/32 2606:4700::/32 2803:f800::/32 2405:b500::/32 2405:8100::/32 2a06:98c0::/29 2c0f:f248::/32".split(" ")) { const [a, n] = r.split("/"); CLOUD.addSubnet(a, +n, "ipv" + isIP(a)); }
function from(req) {
  const h = (k) => (req.headers.get(k) || "").split(",")[0].trim(), ip = h("x-vercel-forwarded-for") || h("x-real-ip") || h("x-forwarded-for"), real = h("cf-connecting-ip"), kind = isIP(ip);
  return kind && isIP(real) && CLOUD.check(ip, "ipv" + kind) ? { ip: real, cc: h("cf-ipcountry").replace("XX", "") } : { ip, cc: h("x-vercel-ip-country") };
}
const PLAT = ["windows", "mac", "linux", "iphone", "android", "other"], FROM = "tiktok instagram snapchat facebook youtube x reddit discord github google bing varhex abroadyield other direct".split(" "), APPS = "tiktok instagram snapchat facebook edge opera samsung firefox chrome safari other".split(" ");
const REPO = "https://raw.githubusercontent.com/rkfteamdiscord-afk/zrk-browser/";

export function make(env = process.env, own = {}) {
  const raw = env.ZRK_SECRET || "", good = /^[0-9a-f]{128}$/.test(raw);
  const KEY = good ? Buffer.from(raw.slice(0, 64), "hex") : null, CHECK = good ? Buffer.from(raw.slice(64), "hex") : null;
  const mac = (...x) => createHmac("sha256", KEY || "").update(JSON.stringify(x)).digest("base64url");
  const name = (...x) => createHmac("sha256", KEY || "").update(JSON.stringify(["name", ...x])).digest("hex");
  const url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL, tok = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
  const store = own.store || (!good ? memory() : env.ZRK_DATA ? memory(env.ZRK_DATA) : url && tok ? redis(url, tok) : abacus(name, known, env.ABACUS_BASE));
  const quick = memory(); // first guard, in this machine's memory: costs nothing

  /* ---------- small tools ---------- */
  const same = (a, b) => timingSafeEqual(createHash("sha256").update(String(a)).digest(), createHash("sha256").update(String(b)).digest());
  const answer = (body, status, more = {}) => { const h = new Headers({ ...RULES, "Cache-Control": "no-store" }); for (const [k, v] of Object.entries(more)) [v].flat().forEach((x, i) => (i ? h.append(k, x) : h.set(k, x))); return new Response(body, { status, headers: h }); };
  const lost = () => answer(LOST, 404, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=0, must-revalidate" });
  const go = (to, more = {}) => answer(null, 303, { Location: to, ...more });
  const secret = (html, status, n, extra = "") => answer(html, status, { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex, nofollow, noarchive", "Content-Security-Policy": `default-src 'none'; ${extra}style-src 'nonce-${n}'; font-src 'self'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'; require-trusted-types-for 'script'; trusted-types 'none'` });
  /** Asked by our own page, not by another site. */
  const ours = (req) => {
    const o = req.headers.get("origin"), h = req.headers.get("x-forwarded-host") || req.headers.get("host"), s = req.headers.get("sec-fetch-site");
    if (!o || !h || (s && s !== "same-origin")) return false;
    try { return new URL(o).host === h; } catch { return false; }
  };
  /** The visitor's address, never kept: only a mark made from it, that changes every day. IPv6 homes count as one. */
  const who = (req) => {
    let { ip } = from(req);
    if (ip.includes(":") && !ip.includes(".")) { const [a, b] = ip.split("::"), l = a.split(":").filter(Boolean), r = (b || "").split(":").filter(Boolean); if (b !== undefined) while (l.length + r.length < 8) l.push("0"); ip = [...l, ...r].slice(0, 4).map((x) => x.padStart(4, "0")).join(":"); }
    return mac("who", new Date().toISOString().slice(0, 10), ip).slice(0, 16);
  };
  async function text(req, max) {
    if (+(req.headers.get("content-length") || 0) > max) return null;
    if (!req.body) return "";
    const r = req.body.getReader(), out = []; let size = 0;
    for (;;) { const { done, value } = await r.read(); if (done) break; if ((size += value.length) > max) { await r.cancel().catch(() => {}); return null; } out.push(value); }
    return Buffer.concat(out).toString("utf8");
  }

  /* ---------- the current version, read from the public releases ---------- */
  const kept = {};
  async function outside(k, u, ms, read) {
    const c = kept[k];
    if (c && c.until > Date.now()) return c.v;
    const job = (kept[k + "+"] ||= fetch(u, { signal: AbortSignal.timeout(3000), headers: { "user-agent": "zrk-site" } }).then(async (r) => (r.ok ? read(await r.json()) : null)).catch(() => null).then((v) => { delete kept[k + "+"]; kept[k] = { v: v ?? c?.v ?? null, until: Date.now() + (v ? 600e3 : 60e3) }; return kept[k].v; }));
    return Promise.race([job, new Promise((ok) => setTimeout(() => ok(c?.v ?? null), ms))]);
  }
  const version = (ms) => outside("v", (env.ZRK_LATEST || REPO + "main/download/latest.json"), ms, (j) => (/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(j?.version) ? j.version : null));
  const github = () => outside("g", (env.ZRK_STATS || REPO + "stats/stats.json"), 2500, (j) => (j && typeof j.total === "object" ? { people: j.people ? 1 : 0, windows: +j.total.windows || 0, mac: +j.total.mac || 0, linux: +j.total.linux || 0, maj: +j.total.maj || 0 } : null)).then((g) => g && (g.people ? g : { ...g, windows: Math.max(0, g.windows - 9), mac: Math.max(0, g.mac - 1), linux: Math.max(0, g.linux - 27), maj: Math.max(0, g.maj - 5) }));

  /* ---------- counting ---------- */
  const two = (n) => String(n).padStart(2, "0"), dayOf = (t) => new Date(t).toISOString().slice(0, 10);
  const week = (t) => { const x = new Date(dayOf(t)); x.setUTCDate(x.getUTCDate() + 4 - (x.getUTCDay() || 7)); return [x.getUTCFullYear(), Math.ceil(((x - Date.UTC(x.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7)]; };
  const pick = (l, v) => (l.includes(v) ? v : "other");
  const platform = (u) => (/iphone|ipad|ipod/i.test(u) ? "iphone" : /android/i.test(u) ? "android" : /windows/i.test(u) ? "windows" : /mac os|macintosh/i.test(u) ? "mac" : /linux|x11/i.test(u) ? "linux" : "other");
  const app = (u) => (/musical_ly|tiktok|bytedance/i.test(u) ? "tiktok" : /instagram/i.test(u) ? "instagram" : /snapchat/i.test(u) ? "snapchat" : /fban|fbav/i.test(u) ? "facebook" : /edg/i.test(u) ? "edge" : /opr\/|opera/i.test(u) ? "opera" : /samsungbrowser/i.test(u) ? "samsung" : /firefox|fxios/i.test(u) ? "firefox" : /chrome|crios/i.test(u) ? "chrome" : /safari/i.test(u) ? "safari" : "other");
  const HOSTS = [[/(^|\.)tiktok\.com$/, "tiktok"], [/(^|\.)instagram\.com$/, "instagram"], [/(^|\.)snapchat\.com$/, "snapchat"], [/(^|\.)(facebook\.com|fb\.com|messenger\.com)$/, "facebook"], [/(^|\.)(youtube\.com|youtu\.be)$/, "youtube"], [/(^|\.)(x\.com|twitter\.com|t\.co)$/, "x"], [/(^|\.)reddit\.com$/, "reddit"], [/(^|\.)(discord\.com|discord\.gg|discordapp\.com)$/, "discord"], [/(^|\.)github\.com$/, "github"], [/(^|\.)google\.[a-z.]{2,6}$/, "google"], [/(^|\.)bing\.com$/, "bing"], [/(^|\.)varhex\.com$/, "varhex"], [/(^|\.)abroadyield\.com$/, "abroadyield"]];
  const source = (r, u, me) => { const t = String(u || "").toLowerCase().slice(0, 24); if (t) return pick(FROM, t); const x = String(r || "").toLowerCase().slice(0, 100); if (!x || x === me) return "direct"; return HOSTS.find(([e]) => e.test(x))?.[1] || "other"; };
  const robot = (u) => u.length < 20 || /bot|crawl|spider|slurp|preview|externalhit|headless|curl|wget|python|axios|node|go-http|java\/|scrapy|monitor/i.test(u);
  const COUNT = { v: 1, l: 1, f: 1, d: 1, c: 1, s: 1 };
  async function count(req, body) {
    let o; try { o = JSON.parse(body); } catch { return lost(); }
    if (!o || typeof o !== "object" || Array.isArray(o) || !Object.hasOwn(COUNT, o.e) || (o.e === "d" && !FILES.includes(o.f))) return lost();
    const u = req.headers.get("user-agent") || "", me = who(req), t = Date.now();
    const busy = (await quick.hit("c" + me, 60)) > 24 || (await quick.hit("all", 60)) > 3000 || (o.e === "v" && (await quick.hit("v" + me, 3600)) > 20);
    if (KEY && !busy && !robot(u) && !inside(req) && !team(req)) {
      const d = dayOf(t), m = "m:" + d.slice(0, 7), l = "l:" + Math.floor(t / 60000), p = platform(u), { cc } = from(req), c = "c:" + (/^[A-Z]{2}$/.test(cc) ? cc : "ZZ"), add = {};
      if (o.e === "v") { const [wy, w] = week(t); add[m] = ["n", "d:" + d.slice(8), c, "p:" + p, "s:" + source(o.r, o.u, req.headers.get("host")), "b:" + app(u), o.o ? "w:old" : "w:new"]; add["y:" + d.slice(0, 4)] = ["n"]; (add["y:" + wy] ??= []).push("w:" + two(w)); add.t = ["n"]; }
      if (o.e === "v" || o.e === "l") add[l] = ["n", c, "p:" + p];
      if (o.e === "f") add[m] = ["f:f"];
      if (o.e === "s") add[m] = ["f:s"];
      if (o.e === "c") { add[m] = ["f:c"]; add.t = ["c"]; }
      if (o.e === "d") { add[m] = ["dl:" + o.f, ...(o.k ? ["f:d"] : [])]; add.t = ["dl", "dl:" + o.f]; }
      try { await store.add(add); } catch {}
    }
    return answer(JSON.stringify({ v: (await version(1200)) || VERSION }), 200, { "Content-Type": "application/json" });
  }
  /** The counters that exist, for a store that cannot list them. */
  function known(h) {
    const c = [...COUNTRIES, "ZZ"].map((x) => "c:" + x), p = PLAT.map((x) => "p:" + x);
    if (h === "t") return ["n", "dl", "c", ...FILES.map((f) => "dl:" + f)];
    if (h[0] === "l") return ["n", ...p];
    if (h[0] === "y") return ["n", "w:" + two(week(Date.now())[1])];
    const now = dayOf(Date.now()), here = h === "m:" + now.slice(0, 7), last = here ? +now.slice(8) : 31, days = []; for (let i = Math.max(1, last - 7); i <= last; i++) days.push("d:" + two(i));
    return here ? ["n", ...days, ...p, ...FROM.map((x) => "s:" + x), ...APPS.map((x) => "b:" + x), "w:new", "w:old", "f:f", "f:d", "f:c", "f:s", ...FILES.map((f) => "dl:" + f), ...c] : days;
  }

  /* ---------- the door ---------- */
  const cookie = (req, n) => (req.headers.get("cookie") || "").split(/; */).find((x) => x.startsWith(n + "="))?.slice(n.length + 1) || "";
  function inside(req) {
    if (!KEY) return false;
    const [exp, id, m] = cookie(req, "__Host-z").split(".");
    return /^\d{10}$/.test(exp || "") && /^[\w-]{22}$/.test(id || "") && +exp > Date.now() / 1000 && +exp < Date.now() / 1000 + DAYS * 86400 + 60 && same(m || "", mac("in", exp, id));
  }
  /** A browser of the team, for a year: its visits are not counted. */
  const LONG = 400 * 86400;
  const team = (req) => { const [exp, id, m] = cookie(req, "__Host-y").split("."); return !!KEY && /^\d{10}$/.test(exp || "") && +exp > Date.now() / 1000 && same(m || "", mac("team", exp, id)); };
  const ticket = (me) => { const exp = String(Math.floor(Date.now() / 1000) + 300), id = randomBytes(16).toString("base64url"); return `${exp}.${id}.${mac("ticket", exp, id, me)}`; };
  function ask(me, status, word = "") {
    const n = randomBytes(16).toString("base64");
    return secret(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Ȥrk</title><meta name="robots" content="noindex"><style nonce="${n}">${panelCss.replace("FONTX", FONTX).replace("FONT", FONT)}</style></head><body class="ask"><form method="post" action="/n" autocomplete="off"><img src="${LOGO}" width="64" height="64" alt=""><label for="c">Ton code</label><input id="c" name="c" type="password" inputmode="numeric" maxlength="64" required autofocus autocomplete="off"><input type="hidden" name="k" value="${ticket(me)}">${word ? `<p role="alert">${word}</p>` : ""}<button>Entrer</button></form></body></html>`, status, n);
  }
  async function form(req, body) {
    const f = new URLSearchParams(body), me = who(req);
    if (KEY && f.has("c") && f.has("k")) return enter(req, f, me);
    if (KEY && f.has("bye") && inside(req)) return go("/", { "Set-Cookie": "__Host-z=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Strict" });
    const n = (k) => (/^\d{1,3}$/.test(f.get(k) || "") ? +f.get(k) : -1), x = n("x"), y = n("y"), h = (k) => req.headers.get("sec-fetch-" + k);
    const home = f.get("l") === "en" ? "/en" : "/"; // the page they came from
    if (!KEY || x < PLACE[0] || x > PLACE[1] || y < PLACE[2] || y > PLACE[3]) return go(home);
    // Safari does not say « a person clicked »; the others do.
    const ua = req.headers.get("user-agent") || "", mute = /AppleWebKit/.test(ua) && !/Chrome\//.test(ua);
    if (h("mode") !== "navigate" || h("dest") !== "document" || (h("user") !== "?1" && !(mute && !h("user")))) return go(home);
    if (inside(req)) return go("/n");
    if ((await quick.hit("door" + me, 3600)) > 20 || (await store.hit("door" + me, 3600).catch(() => 0)) > 20) return go(home);
    return ask(me, 200);
  }
  async function enter(req, f, me) {
    const t0 = Date.now(), [exp, id, m] = String(f.get("k")).split("."), wait = () => new Promise((ok) => setTimeout(ok, Math.max(0, 800 - (Date.now() - t0))));
    if (!/^\d{10}$/.test(exp || "") || !/^[\w-]{22}$/.test(id || "") || +exp < Date.now() / 1000 || !same(m || "", mac("ticket", exp, id, me))) return go("/");
    // The guards must answer: if the store is out, nobody enters. A ticket serves once.
    try {
      if ((await store.hit("once" + id, 400)) !== 1) return go("/");
      // Strangers share a few tries an hour and a day. A browser that already entered has its own: nobody can use them up to keep it out.
      const known = team(req), [mine, hour, day] = await Promise.all([store.hit("try" + me, WINDOW), known ? 0 : store.hit("tries", 3600), known ? 0 : store.hit("triesday", 86400)]);
      if (mine > TRIES || hour > ALL_TRIES || day > DAY_TRIES || (await quick.hit("try" + me, WINDOW)) > TRIES) { await wait(); return ask(me, 429, "Trop d’essais. Reviens dans un quart d’heure."); }
    } catch { await wait(); return ask(me, 503, "Les compteurs ne répondent pas. Réessaie dans une minute."); }
    const code = String(f.get("c")).trim().slice(0, 64), got = await new Promise((ok, no) => scrypt(code, KEY, 32, { N: 32768, r: 8, p: 1, maxmem: 96 << 20 }, (e, k) => (e ? no(e) : ok(k))));
    const right = timingSafeEqual(got, CHECK);
    await wait();
    if (!right) return ask(me, 403, "Ce n’est pas le bon code.");
    const until = String(Math.floor(Date.now() / 1000) + DAYS * 86400), s = randomBytes(16).toString("base64url");
    const far = String(Math.floor(Date.now() / 1000) + LONG);
    return go("/n", { "Set-Cookie": [`__Host-z=${until}.${s}.${mac("in", until, s)}; Path=/; Max-Age=${DAYS * 86400}; Secure; HttpOnly; SameSite=Strict`, `__Host-y=${far}.${s}.${mac("team", far, s)}; Path=/; Max-Age=${LONG}; Secure; HttpOnly; SameSite=Lax`] });
  }

  /* ---------- the panel ---------- */
  async function numbers() {
    const t = Date.now(), d = dayOf(t), m = d.slice(0, 7), p = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5) - 2, 1)).toISOString().slice(0, 7), [wy, w] = week(t), min = Math.floor(t / 60000);
    const early = +d.slice(8) < 8, names = ["m:" + m, "y:" + d.slice(0, 4), "t", "l:" + min, "l:" + (min - 1), "y:" + wy, ...(early ? ["m:" + p] : [])];
    const [[M, Y, T, A, B, W, P = {}], g, v] = await Promise.all([store.all(names), github(), version(2000)]);
    const L = (B.n || 0) > (A.n || 0) ? B : A, day = (i) => { const x = dayOf(t - i * 864e5); return [x, (x.slice(0, 7) === m ? M : P)["d:" + x.slice(8)] || 0]; };
    const list = (k, live) => { const o = {}; for (const [f, n] of Object.entries(M)) if (f.startsWith(k)) o[f.slice(k.length)] = [n, 0]; if (live) for (const [f, n] of Object.entries(L)) if (f.startsWith(k)) (o[f.slice(k.length)] ??= [0, 0])[1] = n; return Object.entries(o).filter(([, x]) => x[0] || x[1]).map(([f, x]) => [f, ...x]).sort((a, b) => b[1] - a[1] || b[2] - a[2]); };
    return { at: t, v: v || VERSION, kind: store.kind, late: [M, Y, T, A, B].some((x) => x.late) ? 1 : 0, live: L.n || 0, sum: [day(0)[1], day(1)[1], W["w:" + two(w)] || 0, M.n || 0, Y.n || 0, T.n || 0], days: [6, 5, 4, 3, 2, 1, 0].map(day), steps: [M.n || 0, M["f:f"] || 0, M["f:d"] || 0, M["f:c"] || 0], sent: M["f:s"] || 0, dl: list("dl:"), dlAll: T.dl || 0, chat: T.c || 0, github: g, countries: list("c:", 1), platforms: list("p:", 1), sources: list("s:"), apps: list("b:"), people: [M["w:new"] || 0, M["w:old"] || 0] };
  }
  async function panel(req, u) {
    if (u.searchParams.has("d")) {
      try { return answer(JSON.stringify(await numbers()), 200, { "Content-Type": "application/json", "X-Robots-Tag": "noindex" }); } catch { return answer("{}", 503, { "Content-Type": "application/json" }); }
    }
    const n = randomBytes(16).toString("base64");
    return secret(panelHtml.replace("STYLE", () => `<style nonce="${n}">${panelCss.replace("FONTX", FONTX).replace("FONT", FONT)}</style>`).replace("SCRIPT", () => `<script nonce="${n}">${panelJs}</script>`).replace("LOGO", LOGO), 200, n, `script-src 'nonce-${n}'; connect-src 'self'; `);
  }

  return async function handle(req) {
    try {
      const u = new URL(req.url, "http://x");
      if (req.method === "GET") return inside(req) ? await panel(req, u) : lost();
      if (req.method !== "POST" || !ours(req) || u.search) return lost();
      const type = (req.headers.get("content-type") || "").split(";")[0].trim();
      const body = type === "text/plain" || type === "application/x-www-form-urlencoded" ? await text(req, 600) : null;
      if (body === null) return lost();
      return type === "text/plain" ? await count(req, body) : await form(req, body);
    } catch { return lost(); }
  };
}
