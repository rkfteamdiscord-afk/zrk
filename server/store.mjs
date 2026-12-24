// Where the numbers live. On Cloudflare, in the site's own object. Else Redis when the project has one (Vercel › Storage), else Abacus with names nobody can guess, else memory or a file (own server).
import fs from "node:fs";
const ADD = "for i=1,#KEYS do for f in string.gmatch(ARGV[i*2-1],'[^|]+') do redis.call('HINCRBY',KEYS[i],f,1) end if tonumber(ARGV[i*2])>0 then redis.call('EXPIRE',KEYS[i],ARGV[i*2]) end end return 1";
const HIT = "local n=redis.call('INCR',KEYS[1]) if n==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]) end return n";
export const COUNTRIES = "FR BE CH CA US GB DE ES IT PT NL LU MA DZ TN SN CI CM CD MG RE GP MQ GF HT BR MX PL RO TR IN JP".split(" ");
const ttl = (h) => (h[0] === "l" ? 300 : 0);

export function redis(url, token) {
  const run = async (list) => {
    const r = await fetch(url.replace(/\/$/, "") + "/pipeline", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(list), signal: AbortSignal.timeout(3500) });
    if (!r.ok) throw new Error("store " + r.status);
    return (await r.json()).map((x) => { if (x.error) throw new Error("store"); return x.result; });
  };
  return {
    kind: "redis",
    add: (o) => { const k = Object.keys(o); return run([["EVAL", ADD, k.length, ...k.map((h) => "z:" + h), ...k.flatMap((h) => [o[h].join("|"), ttl(h)])]]); },
    all: async (names) => (await run(names.map((h) => ["HGETALL", "z:" + h]))).map((l) => { const o = {}; if (Array.isArray(l)) for (let i = 0; i < l.length; i += 2) o[l[i]] = +l[i + 1] || 0; else if (l) for (const [k, v] of Object.entries(l)) o[k] = +v || 0; return o; }),
    hit: async (name, seconds) => +(await run([["EVAL", HIT, 1, "z:h:" + name, seconds]]))[0],
  };
}

export function abacus(name, known, base = "https://abacus.jasoncameron.dev") {
  const at = (h, f) => `${name("space").slice(0, 24)}/${name("n", h, f).slice(0, 32)}`;
  const ask = async (verb, p) => { const r = await fetch(`${base}/${verb}/${p}`, { signal: AbortSignal.timeout(4000), cache: "no-store" }); if (r.status === 404) return 0; if (!r.ok) throw new Error("store " + r.status); return +(await r.json()).value || 0; };
  const seen = new Map(); // what was read lately: these counters are slow to read one by one
  return {
    kind: "abacus",
    add: (o) => Promise.allSettled(Object.entries(o).flatMap(([h, l]) => l.map((f) => (f.startsWith("c:") && !COUNTRIES.includes(f.slice(2)) ? "c:ZZ" : f)).map((f) => ask("hit", at(h, f))))),
    all: async (names) => {
      const jobs = [], out = names.map(() => ({}));
      names.forEach((h, i) => { for (const f of known(h)) { const k = h + "|" + f, c = seen.get(k); if (c && c.until > Date.now()) out[i][f] = c.n; else jobs.push([i, h, f, k]); } });
      const rest = jobs.splice(120);
      for (let i = 0; i < jobs.length; i += 24) {
        const t = Date.now();
        await Promise.all(jobs.slice(i, i + 24).map(async ([j, h, f, k]) => { try { const n = await ask("get", at(h, f)); out[j][f] = n; seen.set(k, { n, until: Date.now() + (h[0] === "l" ? 20e3 : 240e3) }); } catch { out[j].late = 1; } }));
        if (i + 24 < jobs.length) await new Promise((ok) => setTimeout(ok, Math.max(0, 3050 - (Date.now() - t))));
      }
      if (rest.length) out[0].late = 1;
      if (seen.size > 4000) seen.clear();
      return out;
    },
    hit: (n, seconds) => ask("hit", at("h:" + Math.floor(Date.now() / 1000 / seconds), n)),
  };
}

export function memory(file) {
  let db = {}; try { db = JSON.parse(fs.readFileSync(file, "utf8")); } catch {}
  const hits = new Map(); let soon = null;
  const keep = () => { if (!file || soon) return; soon = setTimeout(() => { soon = null; const old = Math.floor(Date.now() / 60000) - 5; for (const k of Object.keys(db)) if (k[0] === "l" && +k.slice(2) < old) delete db[k]; fs.writeFileSync(file + ".new", JSON.stringify(db), { mode: 0o600 }); fs.renameSync(file + ".new", file); }, 2000); soon.unref?.(); };
  return {
    kind: "file",
    add: async (o) => { for (const [h, l] of Object.entries(o)) { const x = (db[h] ??= {}); for (const f of l) x[f] = (x[f] || 0) + 1; } keep(); },
    all: async (names) => names.map((h) => ({ ...db[h] })),
    hit: async (n, seconds) => { const t = Date.now(); if (hits.size > 5000) for (const [k, v] of hits) if (v.until < t) hits.delete(k); const x = hits.get(n); if (x && x.until > t) return ++x.n; hits.set(n, { n: 1, until: t + seconds * 1000 }); return 1; },
  };
}

/** Cloudflare: kept in memory and written every 15 seconds, one line per month, so that the free plan is never used up. The
    tries at the door are written at once: they hold even if the object goes to sleep. */
export function cloud(storage) {
  const db = {}, dirty = new Set(), quick = memory(); let armed = false;
  storage.sql.exec("CREATE TABLE IF NOT EXISTS n(k TEXT PRIMARY KEY, v TEXT, till INTEGER) WITHOUT ROWID");
  const row = (k) => storage.sql.exec("SELECT v, till FROM n WHERE k = ?", k).toArray()[0], put = (k, v, till) => storage.sql.exec("INSERT OR REPLACE INTO n VALUES (?, ?, ?)", k, v, till);
  const load = (h) => (db[h] ??= h[0] === "l" ? {} : JSON.parse(row("z:" + h)?.v || "{}"));
  const soon = () => { if (!armed) { armed = true; return storage.setAlarm(Date.now() + 15000); } };
  return {
    kind: "cloudflare",
    add: async (o) => { for (const [h, l] of Object.entries(o)) { const x = load(h); for (const f of l) x[f] = (x[f] || 0) + 1; if (h[0] !== "l") dirty.add(h); } if (dirty.size) await soon(); },
    all: async (names) => names.map((h) => ({ ...load(h) })),
    hit: async (n, seconds) => {
      if (!n.startsWith("tr")) return quick.hit(n, seconds);
      const t = Date.now(), old = row("h:" + n), live = old && old.till > t, c = live ? +old.v + 1 : 1;
      if (c <= 1000) { put("h:" + n, String(c), live ? old.till : t + seconds * 1000); await soon(); }
      return c;
    },
    keep: () => {
      armed = false; const t = Date.now(), min = Math.floor(t / 60000) - 5;
      for (const h of dirty) put("z:" + h, JSON.stringify(db[h]), 0); dirty.clear();
      for (const h of Object.keys(db)) if (h[0] === "l" && +h.slice(2) < min) delete db[h];
      storage.sql.exec("DELETE FROM n WHERE till > 0 AND till < ?", t);
    },
  };
}
