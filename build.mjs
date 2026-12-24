// node build.mjs [--preview <folder>]  : makes public/ (what visitors receive) and api/n.js (what stays on the server).
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const here = path.dirname(new URL(import.meta.url).pathname), src = path.join(here, "src");
// the packer (esbuild) is only needed to rebuild: here after `npm i --no-save esbuild`, or next door in the browser's folder
const need = ["package.json", "../browser/package.json", "../ether-seek/browser/package.json"].map((f) => createRequire(path.join(here, f))).find((r) => { try { return r.resolve("esbuild"); } catch { return false; } });
if (!need) throw new Error("npm i --no-save esbuild");
const { transform, build } = need("esbuild");
import { RULES } from "./server/headers.mjs";
const at = process.argv.indexOf("--preview"), preview = at > 0, out = preview ? path.resolve(process.argv[at + 1]) : path.join(here, "public");
const read = (f) => fs.readFileSync(path.join(src, f), "utf8"), json = (f) => JSON.parse(read(f));
const F = json("files.json"), SITE = (process.env.SITE || json("site.json").address || "").replace(/\/$/, ""), DISCORD = "https://discord.gg/Ezx8tfyySs";
const RELEASE = "https://github.com/rkfteamdiscord-afk/zrk-browser/releases/latest/download/";
const base = preview ? "" : "/";

/* every file gets its fingerprint in its name: the browser keeps it a year, and a change gives another name */
const made = new Map();
fs.rmSync(path.join(out, "a"), { recursive: true, force: true });
fs.mkdirSync(path.join(out, "a"), { recursive: true });
function put(name, data) {
  const ext = path.extname(name), id = createHash("sha256").update(data).digest("hex").slice(0, 10), p = `a/${id}${ext}`;
  if (!made.has(p)) { fs.writeFileSync(path.join(out, p), data); made.set(p, data.length); }
  return p;
}
let L = "fr"; // the page is written in French; src/en.json holds every sentence in English, src/img/en/ the pictures that contain words
const cache = new Map(), img = (f) => { const n = L === "en" && fs.existsSync(path.join(src, "img/en", f)) ? "en/" + f : f; if (!cache.has(n)) cache.set(n, put(n, n.endsWith(".svg") ? Buffer.from(read("img/" + n).replace(/<!--[\s\S]*?-->/g, "").replace(/>\s+</g, "><").trim()) : fs.readFileSync(path.join(src, "img", n)))); return cache.get(n); };

/* ---------- pieces of the page ---------- */
const LINE = { down: 2.4, globe: 1.8 }, ico = json("icons.json"), icon = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="${LINE[n] ? "none" : "currentColor"}"${LINE[n] ? ` stroke="currentColor" stroke-width="${LINE[n]}" stroke-linecap="round" stroke-linejoin="round"` : ""}><path d="${ico[n]}"/></svg>`;
const wall = [1, 2, 3, 4, 5, 6, 7].map((n) => `<span class="w${n}"><b><u><i></i><i></i></u><u><i></i><i></i></u></b></span>`).join("");
const ORDER = ["monitor", "phone", "love", "bulle", "zed", "pad", "nova", "pixel", "zibo", "mika"];
const DEPTH = { monitor: 5, phone: 11, love: 26, bulle: 20, zed: 12, pad: 24, nova: 15, pixel: 20, zibo: 30, mika: 26 };
const WHEN = { monitor: 0.1, phone: 0.24, nova: 0.5, zed: 0.44, pixel: 0.62, zibo: 0.56, mika: 0.74, pad: 0.68, bulle: 0.84, love: 0.94 };
const FICHE = json("fiche.json");
const S = { hero: json("hero.json"), social: json("social.json") };
const SIZE = { hero: 56, social: 100 };
const scene = (s) => ORDER.filter((n) => S[s].rects[n]).map((n) => { const [, , w, pw, ph] = S[s].rects[n], big = s === "hero";
  return `<span class="${n} ${s[0]}-${n}"><img src="${base}${img(`${s}-${n}.webp`)}" srcset="${base}${img(`${s}-${n}-s.webp`)} ${Math.round(pw / 2)}w, ${base}${img(`${s}-${n}.webp`)} ${pw}w" sizes="(max-width:900px) ${Math.round(w * 1.18)}vw, ${Math.round(w * SIZE[s] / 100)}vw" width="${pw}" height="${ph}" alt=""${big ? (n === "monitor" || n === "phone" ? ' fetchpriority="high"' : "") : ' loading="lazy"'} decoding="async"></span>`; }).join("");
const places = Object.keys(S).flatMap((s) => Object.entries(S[s].rects).map(([n, [x, y, w]]) => `.${s[0]}-${n}{left:${x}%;top:${y}%;width:${w}%;--z:${DEPTH[n]};--d:${WHEN[n]}s}`)).join("");
const LOOKS = [["zrk", "Ȥrk", "La page d’accueil de Ȥrk avec ses capsules de couleur"], ["orage", "Nuit d’orage", "Ȥrk avec une chambre décorée pour Noël, l’orage derrière la fenêtre"], ["chalet", "Chalet sous la neige", "Ȥrk avec un chalet, un feu de cheminée et la neige dehors"], ["foret", "Cabane en forêt", "Ȥrk avec une cabane et un feu de camp dans la forêt"]];
const looks = () => LOOKS.map(([id, name, alt], i) => `<button type="button" aria-pressed="${!i}" data-alt="${alt}" data-src="${base}${img(`look-${id}.webp`)}" data-tel="${base}${img(`look-${id}-tel.webp`)}" data-set="${base}${img(`look-${id}-s.webp`)} 900w, ${base}${img(`look-${id}.webp`)} 1800w"><img src="${base}${img(`mini-${id}.webp`)}" width="228" height="143" alt="" loading="lazy">${name}</button>`).join("\n        ");
const c = (k, t) => `<span class="${k}">${t}</span>`;
const CODE = { fr: ["// Les jours avant Noël, sur l’accueil", "noel", "reste", "Noël", "Encore **", "** jours", "L’année qui passe"], en: ["// Days left until Christmas", "xmas", "left", "Christmas", "**", "** days left", "The year so far"] };
const code = () => { const [say, day, left, title, a, z, year] = CODE[L]; return [c("m", say), `${c("k", "const")} ${day} = ${c("k", "new")} ${c("f", "Date")}(${c("n", "2026")}, ${c("n", "11")}, ${c("n", "25")});`, `${c("k", "const")} ms = ${day} - Date.${c("f", "now")}();`, `${c("k", "const")} ${left} = Math.${c("f", "ceil")}(ms / ${c("n", "864e5")});`, "", `zrk.${c("f", "card")}({`, `  title: ${c("t", `"${title}"`)},`, `  color: ${c("t", '"#ff5a6e"')},`, `  text: ${c("t", `"${a}"`)} + ${left} +`, `    ${c("t", `"${z}"`)},`, "  bars: [{", `    name: ${c("t", `"${year}"`)},`, `    value: ${c("n", "365")} - ${left}, max: ${c("n", "365")},`, "  }],", "});"].join("&#10;"); };
const brands = () => [["xbox", "Xbox"], ["playstation", "PlayStation"], ["steam", "Steam"], ["epicgames", "Epic Games"], ["fortnite", "Fortnite"], ["nintendoswitch", "Nintendo Switch"], ["roblox", "Roblox"], ["minecraft", "Minecraft"]].map(([f, n]) => `<img src="${base}${img(`b-${f}.webp`)}" width="192" height="192" alt="${n}" loading="lazy">`).join("");
const news = () => json("news.json").map((n, i) => `      <article class="up r" data-c="${n.c}" data-i="${i}"><div class="t"><span class="num">${n.v}</span><time datetime="${n.date}">${n.jour}</time><h3>${n.title}</h3>${n.text.map((x) => `<p>${x}</p>`).join("")}</div><figure${n.full ? ' class="full"' : ""}><picture>${n.tel ? `<source media="(max-width:900px)" srcset="${base}${img(n.tel)}" width="900" height="1020">` : ""}<img src="${base}${img(n.img)}" width="1600" height="1000" alt="${n.alt}" loading="lazy"></picture></figure></article>`).join("\n");
const newsCss = json("news.json").map((n, i) => `.up[data-i="${i}"]{--n:${i};--c:${n.c};--bg:${n.bg}}`).join("");
const BETA = `<i class="beta">bêta</i>`;
const url = (k) => (preview ? "#telecharger" : "/telecharger/" + k), mo = (k) => F.files[k].mo + "&nbsp;Mo";
const line = (k, i, name, more, last = `<a class="btn" href="${url(k)}" data-dl>Télécharger<span class="sr"> pour ${name}</span>${BETA}</a>`) => `      <li${F.files[k] ? ` data-f="${k}"` : ""}>${icon(i)}<div><b>${name}</b><span>${more}</span></div>${last}</li>`;
const files = [
  line("windows", "windows", "Windows", `10 et 11, 64&nbsp;bits&nbsp;· version <i data-v>${F.version}</i>&nbsp;· ${mo("windows")}`),
  line("linux", "linux", "Linux, toutes distributions", `AppImage, se met à jour toute seule&nbsp;· version <i data-v>${F.version}</i>&nbsp;· ${mo("linux")}`),
  line("deb", "ubuntu", "Ubuntu, Debian, Mint", `.deb&nbsp;· version <i data-v>${F.version}</i>&nbsp;· ${mo("deb")}`),
  line("rpm", "fedora", "Fedora, openSUSE", `.rpm&nbsp;· version <i data-v>${F.version}</i>&nbsp;· ${mo("rpm")}`),
  line("mac", "apple", "Mac", `Puce Apple et Intel&nbsp;· version ${F.mac}&nbsp;· ${mo("mac")}${F.mac !== F.version ? ". La nouvelle version arrive." : ""}`),
  line("console", "pad", "Console passée sous Linux", "Prends l’AppImage et tente. On ne l’a pas encore essayée nous-mêmes.", ""),
].join("\n");
const hashes = Object.values(F.files).map((f) => `<div><dt>${f.file}</dt><dd>${f.sha}</dd></div>`).join("");
const tpl = (k, t) => `<template data-ver-${k}>${t}</template>`;
const vers = [tpl("windows", `Version <b data-v>${F.version}</b>&nbsp;· Windows 10 et 11&nbsp;· ${mo("windows")}&nbsp;· gratuit`), tpl("linux", `Version <b data-v>${F.version}</b>&nbsp;· Linux 64&nbsp;bits&nbsp;· ${mo("linux")}&nbsp;· gratuit`), tpl("mac", `Version <b>${F.mac}</b>&nbsp;· puce Apple et Intel&nbsp;· ${mo("mac")}&nbsp;· gratuit${F.mac !== F.version ? `<small>La ${F.version} pour Mac arrive.</small>` : ""}`), tpl("iphone", `Version <b data-v>${F.version}</b> pour Windows, Linux et Mac`), tpl("android", `Version <b data-v>${F.version}</b> pour Windows, Linux et Mac`)].join("");
const GANG = [["social-zed", 0.74, -14, -4, "1.5vw", ""], ["social-nova", 1, 18, 5, "13vw", ""], ["hero-zibo", 0.7, -20, 6, "auto", "3vw", "46vh"], ["social-pixel", 0.94, 14, -5, "auto", "13.5vw"], ["social-mika", 0.8, -16, 6, "auto", "1.5vw"]];
const BURST = [["hero-love", 92, -430, 60, -18], ["hero-bulle", 150, 440, 20, 8], ["hero-love", 54, -330, -34, 14], ["hero-pad", 170, -520, 230, -16], ["hero-love", 62, 350, 190, 20]];
const gang = () => GANG.map(([f], i) => `<span data-g="${i}"><img src="${base}${img(f + "-s.webp")}" alt="" loading="lazy"></span>`).join("");
const burst = () => BURST.map(([f], i) => `<img src="${base}${img(f + "-s.webp")}" alt="" data-b="${i}">`).join("");
const gangCss = GANG.map(([, g, r, o, l, rr, bo], i) => `.gang [data-g="${i}"]{--k:${i};--g:${g};--ro:${r}deg;--ho:${o}deg;--l:${l};${rr ? `--rr:${rr};` : ""}${bo ? `bottom:${bo};--jx:240%;--jy:-60%` : ""}}`).join("") + BURST.map(([, s, x, y, r], i) => `.burst [data-b="${i}"]{--k:${i};--s:${s}px;--x:${x}px;--y:${y}px;--r:${r}deg}`).join("");
const haut = () => preview ? `<p class="top"><a href="#haut"><img src="${img("haut.webp")}" width="320" height="56" alt="Retour en haut"></a></p>` : `<form method="post" action="/n">${L === "en" ? '<input type="hidden" name="l" value="en">' : ""}<input type="image" src="/${img("haut.webp")}" width="320" height="56" alt="Retour en haut"></form>`;

const flip = () => (L === "fr" ? `<a class="lang" href="${preview ? "en.html" : "/en"}" hreflang="en" lang="en" aria-label="English">${icon("globe")}<span>English</span></a>` : `<a class="lang" href="${preview ? "index.html" : "/"}" hreflang="fr" lang="fr" aria-label="Français">${icon("globe")}<span>Français</span></a>`);

/* ---------- English: every sentence of the finished page is looked up; one that is missing stops the build ---------- */
const EN = json("en.json"), same = new Set(EN["="]), unused = new Set(Object.keys(EN).filter((k) => k !== "=")), missing = new Set();
const flat = (t) => t.replace(/&nbsp;|&#8239;|[\u00a0\u202f]/g, " ").replace(/\s+/g, " ").trim(), NUM = /\d+(?:\.\d+)*/g;
function say(t) {
  const f = flat(t), k = f.replace(NUM, "#");
  if (!/\p{L}/u.test(f) || same.has(k) || /^[\w.-]+\.(exe|dmg|AppImage|deb|rpm)$|^[0-9a-f]{64}$/.test(f)) return t;
  if (EN[k] === undefined) { missing.add(k); return t; }
  unused.delete(k); const n = f.match(NUM) || []; let i = 0; const v = EN[k].replace(/#/g, () => n[i++]);
  return (/^[,.:;!?]/.test(v) ? "" : /^(?:\s|&nbsp;)*/.exec(t)[0]) + v + /(?:\s|&nbsp;)*$/.exec(t)[0];
}
function english(html) {
  let skip = "";
  return html.split(/(<[^>]+>)/).map((x) => {
    if (x[0] !== "<") return skip ? x : say(x);
    const tag = /^<\/?([a-z0-9]+)/i.exec(x)?.[1], end = x[1] === "/";
    if (skip) { if (end && tag === skip) skip = ""; return x; }
    if (!end && (/^(pre|code)$/.test(tag) || (tag === "a" && / hreflang=/.test(x)))) { skip = tag; return x; }
    if (tag === "meta" && !/(name|property)="(description|og:title|og:description)"/.test(x)) return x;
    return x.replace(/ (alt|aria-label|content|title|data-alt)="([^"]*)"/g, (all, a, v) => ` ${a}="${say(v)}"`);
  }).join("");
}

/* ---------- files ---------- */
const LENS = ["lens-a.png", "lens-b.png", "lens-m.png"];
const fill = (t, extra = {}) => t.replace(/\{\{([^}]+)\}\}/g, (all, k) => {
  const [a, b] = k.split(":");
  const v = { ...extra, beta: BETA, fw: FICHE[0], fh: FICHE[1], wall, looks, code, brands, news, more: json("more.json"), files, hashes, gang, burst, haut, flip, places, v: F.version, mo: F.files.windows.mo, lang: L, discord: DISCORD, base }[a];
  if (v !== undefined) return typeof v === "function" ? v() : v;
  if (a === "img") return extra.css ? img(b).replace("a/", "") : base + img(b);
  if (a === "i") return icon(b);
  if (a === "scene") return scene(b);
  if (a === "aspect") return S[b].aspect;
  throw new Error("unknown " + all);
});
const sri = (b) => "sha384-" + createHash("sha384").update(b).digest("base64");
const css = (await transform(fill(read("site.css"), { css: true }) + newsCss + gangCss + read("small.css"), { loader: "css", minify: true, target: ["safari15", "chrome100", "firefox100"], legalComments: "none" })).code.trim();
const js = (await transform(`(()=>{${read("site.js").replace(/\{\{live\}\}/, preview ? "0" : "1").replace(/\{\{base\}\}/, base).replace("{{lens}}", LENS.map((x) => base + img(x)).join())}})()`, { minify: true, target: "es2022", legalComments: "none" })).code.trim();
const cssAt = put("s.css", css), jsAt = put("s.js", js), own = (p, b) => (preview ? "" : ` integrity="${sri(b)}" crossorigin`);
const addr = () => SITE + (L === "en" ? "/en" : "/"), og = () => SITE ? `<meta property="og:url" content="${addr()}">\n<meta property="og:locale" content="${L === "en" ? "en_US" : "fr_FR"}">\n<meta property="og:image" content="${SITE}/${img("og.jpg")}">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta name="twitter:card" content="summary_large_image">\n<link rel="canonical" href="${addr()}">\n<link rel="alternate" hreflang="fr" href="${SITE}/">\n<link rel="alternate" hreflang="en" href="${SITE}/en">` : "";
const squeeze = (t) => t.replace(/<!--[\s\S]*?-->/g, "").replace(/\n\s*/g, "\n").replace(/>\n+</g, "><").replace(/\n+/g, " ").replace(/> </g, (m) => m).trim();
const pageOf = (l) => { L = l; const t = squeeze(fill(read("page.html").replace("{{css}}", `<link rel="stylesheet" href="${base}${cssAt}"${own(cssAt, css)}>`).replace("{{js}}", `<script src="${base}${jsAt}"${own(jsAt, js)} defer></script>`).replace("data-play>", `data-play data-son="${base}${img("onde.mp3")}">`).replace("</main>", `</main>${vers}`), { og: preview ? `<meta name="claude:search" content="Aperçu du site de téléchargement de Ȥrk, le navigateur new gen : une page d’accueil avec une scène 3D et des personnages, les fonctions, les nouveautés, Ȥrk Social et les fichiers à télécharger. Look clair en verre, capsules de couleur animées. Autres noms : landing page, page de téléchargement.">` : og })); return l === "en" ? english(t) : t; };
const page = pageOf("fr"), pageEn = pageOf("en"); L = "fr";
if (missing.size || unused.size) { console.error("src/en.json — missing:\n" + [...missing].map((x) => JSON.stringify(x)).join("\n") + "\nno longer used:\n" + [...unused].map((x) => JSON.stringify(x)).join("\n")); process.exit(1); }
fs.writeFileSync(path.join(out, "index.html"), page); fs.writeFileSync(path.join(out, "en.html"), pageEn);
if (!preview) {
  const small = (await transform(fill(read("404.css"), { css: true }), { loader: "css", minify: true, target: ["safari15"] })).code.trim(), sAt = put("4.css", small);
  const lost = squeeze(fill(read("404.html").replace("{{css}}", `<link rel="stylesheet" href="/${sAt}"${own(sAt, small)}>`)));
  fs.writeFileSync(path.join(out, "404.html"), lost);
  fs.writeFileSync(path.join(out, "robots.txt"), "User-agent: *\nAllow: /\n");
  fs.mkdirSync(path.join(out, ".well-known"), { recursive: true });
  fs.writeFileSync(path.join(out, ".well-known/security.txt"), `Contact: ${DISCORD}\nPreferred-Languages: fr, en\nExpires: ${new Date(Date.now() + 364 * 864e5).toISOString().slice(0, 10)}T00:00:00.000Z\n`);
  for (const [from, to] of [["vercel", "api/n.js"], ["cloud", "cloud/n.js"]]) await build({ entryPoints: [path.join(here, `server/${from}.mjs`)], outfile: path.join(here, to), external: ["cloudflare:workers"], bundle: true, platform: "node", format: "esm", target: "node20", minifyWhitespace: true, legalComments: "none", define: { LOST: JSON.stringify(lost), VERSION: JSON.stringify(F.version), FONT: JSON.stringify("/" + img("outfit.woff2")), FONTX: JSON.stringify("/" + img("outfit-ext.woff2")), LOGO: JSON.stringify("/" + img("logo.svg")) }, loader: { ".css": "text", ".txt": "text" } });
}
if (!preview) {
  const list = (o) => Object.entries(o).map(([key, value]) => ({ key, value }));
  fs.writeFileSync(path.join(here, "vercel.json"), JSON.stringify({
    $schema: "https://openapi.vercel.sh/vercel.json", framework: null, installCommand: "", buildCommand: "", outputDirectory: "public", cleanUrls: true, trailingSlash: false,
    functions: { "api/n.js": { maxDuration: 60 } },
    rewrites: [{ source: "/n", destination: "/api/n" }],
    redirects: Object.entries(F.files).map(([k, f]) => ({ source: "/telecharger/" + k, destination: RELEASE + f.file, permanent: false })),
    headers: [{ source: "/((?!n$|api/).*)", headers: list(RULES) }, { source: "/a/(.*)", headers: list({ "Cache-Control": "public, max-age=31536000, immutable" }) }],
  }, null, 2) + "\n");
}
/* ---------- the same site on Cloudflare: its own rules, moves and settings (wrangler.jsonc) ---------- */
if (!preview) {
  const HOSTS = json("site.json").cloudflare || [];
  fs.writeFileSync(path.join(out, "_headers"), "/*\n" + Object.entries(RULES).map(([k, v]) => `  ${k}: ${v}\n`).join("") + "/a/*\n  Cache-Control: public, max-age=31536000, immutable\n");
  fs.writeFileSync(path.join(out, "_redirects"), Object.entries(F.files).map(([k, f]) => `/telecharger/${k} ${RELEASE + f.file} 307\n`).join(""));
  fs.writeFileSync(path.join(here, "wrangler.jsonc"), JSON.stringify({
    name: "zrk", main: "cloud/n.js", compatibility_date: "2026-11-01", compatibility_flags: ["nodejs_compat"],
    assets: { directory: "public", binding: "FILES", html_handling: "auto-trailing-slash", not_found_handling: "404-page", run_worker_first: ["/n"] },
    durable_objects: { bindings: [{ name: "COUNT", class_name: "Count" }] }, migrations: [{ tag: "v1", new_sqlite_classes: ["Count"] }],
    ...(HOSTS.length ? { routes: HOSTS.map((pattern) => ({ pattern, custom_domain: true })) } : {}), workers_dev: !HOSTS.length, preview_urls: false, keep_vars: true, observability: { enabled: false },
  }, null, 2) + "\n");
}
const total = [...made.values()].reduce((a, b) => a + b, 0);
console.log(`${preview ? "preview" : "site"}: ${made.size} files, ${(total / 1024).toFixed(0)} KB; page ${(page.length / 1024).toFixed(1)} KB, style ${(css.length / 1024).toFixed(1)} KB, script ${(js.length / 1024).toFixed(1)} KB`);
