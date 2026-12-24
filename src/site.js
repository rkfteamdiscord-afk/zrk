// The page works without this file: it adapts the button to the device, moves the slides and says thank you.
const d = document, h = d.documentElement, $ = (s, r = d) => r.querySelector(s), $$ = (s, r = d) => [...r.querySelectorAll(s)];
h.classList.add("js");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const T = (fr, en) => (h.lang === "en" ? en : fr);
const LIVE = "{{live}}" === "1", BASE = "{{base}}";
const get = (k, s = localStorage) => { try { return s.getItem(k); } catch { return null; } };
const put = (k, v, s = localStorage) => { try { s.setItem(k, v); } catch {} };

/* ---------- counters: no name, no identifier ---------- */
const tell = (o) => LIVE ? fetch("/n", { method: "POST", body: JSON.stringify(o), keepalive: true, headers: { "content-type": "text/plain" }, credentials: "same-origin", cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null) : Promise.resolve(null);
const host = (() => { try { return new URL(d.referrer).hostname; } catch { return ""; } })();
const first = !get("zv", sessionStorage);
tell(first ? { e: "v", r: host, u: new URLSearchParams(location.search).get("utm_source") || "", o: get("zv") ? 1 : 0 } : { e: "l" }).then((a) => a && fresh(a.v));
put("zv", "1", sessionStorage); put("zv", "1");
setInterval(() => d.visibilityState === "visible" && tell({ e: "l" }), 60000);
const newer = (a, b) => { const x = a.split(".").map(Number), y = b.split(".").map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
let shown = $("[data-v]")?.textContent || "";
/** A version published after this page was made. */
function fresh(v) {
  if (/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(v || "") && newer(v, shown || "0.0.0")) { shown = v; $$("[data-v]").forEach((x) => (x.textContent = v)); }
}

/* ---------- which device is this ---------- */
const ua = navigator.userAgent, pf = navigator.userAgentData?.platform || navigator.platform || "";
const os = /android/i.test(ua) ? "android" : /iphone|ipod/i.test(ua) ? "iphone" : /ipad/i.test(ua) || (/mac/i.test(pf) && navigator.maxTouchPoints > 1) ? "ipad" : /win/i.test(pf) || /windows/i.test(ua) ? "windows" : /mac/i.test(pf) ? "mac" : /linux|x11/i.test(pf + ua) && !/cros/i.test(ua) ? "linux" : "";
const cta = $("[data-cta]"), ver = $("[data-ver]"), phone = /android|iphone|ipad/.test(os);
const row = os && $(`.list [data-f="${os}"]`);
if (row) {
  row.classList.add("mine");
  const a = $("a", row);
  cta.href = a.href; cta.dataset.f = os;
  $("[data-label]", cta).textContent = T("Télécharger pour ", "Download for ") + { windows: "Windows", mac: "Mac", linux: "Linux" }[os];
  $(".os", cta).replaceChildren($("svg", row).cloneNode(true));
  const t = $("[data-ver-" + os + "]")?.content; if (t) ver.replaceChildren(t.cloneNode(true));
} else if (phone) {
  $(".beta", cta)?.remove();
  $("[data-label]", cta).textContent = T("Envoyer le lien à mon ordinateur", "Send the link to my computer");
  const t = $(os === "android" ? "[data-ver-android]" : "[data-ver-iphone]")?.content; if (t) ver.replaceChildren(t.cloneNode(true));
  const label = $("[data-label]", cta), was = label.textContent;
  cta.addEventListener("click", async (e) => {
    e.preventDefault();
    const url = location.origin + location.pathname;
    try {
      if (navigator.share) await navigator.share({ title: d.title, url });
      else { await navigator.clipboard.writeText(url); label.textContent = T("Lien copié", "Link copied"); setTimeout(() => (label.textContent = was), 2400); }
      tell({ e: "s" });
    } catch (x) { if (x?.name !== "AbortError") $("#telecharger").scrollIntoView(); }
  });
}

/* ---------- slides ---------- */
const seen = new IntersectionObserver((l) => l.forEach((x) => { if (x.isIntersecting) { x.target.classList.add("on"); seen.unobserve(x.target); if (x.target.closest("#fonctions")) mark("f"); } }), { rootMargin: "0px 0px -14% 0px", threshold: .12 });
$$(".s").forEach((s) => $$(".r", s).forEach((x, i) => { x.style.setProperty("--w", Math.min(i, 4) * .09 + "s"); seen.observe(x); }));
$$(".social-scene, .giant").forEach((x) => seen.observe(x));
const done = new Set();
function mark(e) { if (!done.has(e) && !get("z" + e, sessionStorage)) { done.add(e); put("z" + e, "1", sessionStorage); tell({ e }); } }
const slides = $$("[data-slide]");
const now = new IntersectionObserver((l) => { for (const x of l) if (x.isIntersecting) h.dataset.s = x.target.dataset.slide; }, { rootMargin: "-50% 0px -49.9% 0px" });
slides.forEach((s) => now.observe(s));
const hero = $(".hero"), bar = $(".get");
new IntersectionObserver(([x]) => { h.classList.toggle("down", !x.isIntersecting); bar.tabIndex = x.isIntersecting ? -1 : 0; }).observe($(".hero .cta"));
/* scenes out of sight do not move */
const eye = new IntersectionObserver((l) => l.forEach((x) => x.target.classList.toggle("away", !x.isIntersecting)));
$$(".hero, .social, .onde, .voix").forEach((x) => eye.observe(x));

/* the 3D pieces follow the pointer a little, each at its own depth */
if (!calm && matchMedia("(hover: hover) and (pointer: fine)").matches) {
  let q = 0, X = 0, Y = 0;
  addEventListener("pointermove", (e) => {
    X = e.clientX / innerWidth - .5; Y = e.clientY / innerHeight - .5;
    q ||= requestAnimationFrame(() => { q = 0; for (const s of $$("[data-scene]")) if (!s.closest(".away")) { s.style.setProperty("--px", (-X * 2).toFixed(3)); s.style.setProperty("--py", (-Y * 2).toFixed(3)); } });
  }, { passive: true });
}
/* Liquid Glass: the edge bends what is behind it, where the browser can draw that */
const maps = "{{lens}}".split(",");
if (navigator.userAgentData?.brands?.some((b) => b.brand === "Chromium") && !navigator.userAgentData.mobile) {
  const NS = "http://www.w3.org/2000/svg", mk = (n, a, p) => { const e = d.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p?.append(e); return e; };
  Promise.all(maps.map((src) => { const i = new Image(); i.src = src; return i.decode(); })).then(() => {
    const svg = mk("svg", { width: 0, height: 0, "aria-hidden": "true", class: "sr" }, d.body);
    $$(".lg").forEach((x, n) => {
      const f = mk("filter", { id: "lens" + n, x: 0, y: 0, width: 1, height: 1, primitiveUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB" }, svg);
      const p = maps.map((href, i) => mk("feImage", { href, x: 0, y: 0, width: 1, height: 1, preserveAspectRatio: "none", result: "p" + i }, f)), g = mk("feMerge", { result: "m" }, f);
      [2, 0, 1].forEach((i) => mk("feMergeNode", { in: "p" + i }, g));
      mk("feGaussianBlur", { in: "SourceGraphic", stdDeviation: 3.4, result: "b" }, f);
      const m = mk("feDisplacementMap", { in: "b", in2: "m", xChannelSelector: "R", yChannelSelector: "G" }, f);
      const fit = () => { const w = x.offsetWidth, t = x.offsetHeight, r = t / 2; [[0, r], [w - r, r], [r - 1, w - t + 2]].forEach(([l, s], i) => { p[i].setAttribute("x", l); p[i].setAttribute("width", Math.max(1, s)); p[i].setAttribute("height", t); }); m.setAttribute("scale", t * .95); };
      fit(); new ResizeObserver(fit).observe(x); x.style.setProperty("--lens", `url(#lens${n})`);
    });
    h.classList.add("lens");
  }).catch(() => {});
}

/* ---------- the other language opens at the same place ---------- */
$(".lang").addEventListener("click", (e) => { const s = slides.filter((x) => x.id && x.getBoundingClientRect().top < innerHeight / 2).at(-1); if (s) e.currentTarget.hash = s.id; });

/* ---------- looks ---------- */
const looks = $("[data-looks]"), picks = $$(".picks button");
picks.forEach((b) => b.addEventListener("click", (e) => {
  if (b.getAttribute("aria-pressed") === "true") return;
  picks.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  const i = new Image(), r = looks.getBoundingClientRect();
  i.alt = b.dataset.alt; i.className = "new"; if (matchMedia("(max-width:900px)").matches) i.src = b.dataset.tel; else { i.sizes = "62vw"; i.srcset = b.dataset.set; i.src = b.dataset.src; }
  i.style.setProperty("--cx", (e.clientX ? e.clientX - r.left : r.width) + "px"); i.style.setProperty("--cy", (e.clientY ? e.clientY - r.top : r.height / 2) + "px");
  i.decode().catch(() => {}).then(() => { looks.append(i); setTimeout(() => [...looks.children].slice(0, -1).forEach((x) => x.remove()), calm ? 0 : 1000); });
}));

/* ---------- the melody ---------- */
const air = $("[data-air]"), play = $("[data-play]"), say = $("[data-playtext]");
let son = null, t1, t2;
/* seen on the way: the page goes from one to the other, without the sound */
new IntersectionObserver(([x]) => { if (son && !son.paused) return; clearTimeout(t1); clearTimeout(t2); air.classList.remove("sing", "got"); if (!x.isIntersecting) return; if (calm) return void air.classList.add("got"); t1 = setTimeout(() => air.classList.add("sing"), 500); t2 = setTimeout(() => { air.classList.remove("sing"); air.classList.add("got"); }, 2900); }, { threshold: .6 }).observe($(".tel"));
play.addEventListener("click", () => {
  clearTimeout(t1); clearTimeout(t2); if (son && !son.paused) { son.pause(); return end(false); }
  son ||= new Audio(play.dataset.son);
  son.currentTime = 0; air.classList.remove("got"); air.classList.add("sing"); say.textContent = T("Arrêter", "Stop");
  son.onended = () => end(true); son.play().catch(() => end(false));
});
function end(ok) { air.classList.remove("sing"); if (ok) air.classList.add("got"); say.textContent = ok ? T("Reçue. Réécouter", "Received. Play again") : T("Écouter la mélodie", "Play the melody"); }

/* ---------- download, then thank you ---------- */
const merci = $(".merci"), title = $("[data-letters]"), steps = $("[data-steps]"), again = $("[data-again]");
{
  const words = title.textContent.split(" "); let k = 0;
  title.setAttribute("aria-label", title.textContent); title.replaceChildren();
  words.forEach((w, n) => { const em = d.createElement("em"); em.setAttribute("aria-hidden", "true"); for (const c of w) { const i = d.createElement("i"); i.textContent = c; i.style.setProperty("--k", k++); em.append(i); } title.append(em, n < words.length - 1 ? " " : ""); });
}
function thanks(f, href, at) {
  tell({ e: "d", f, k: get("zd", sessionStorage) ? 0 : 1 }); put("zd", "1", sessionStorage);
  steps.replaceChildren($(`[data-help="${f}"]`).content.cloneNode(true)); [...steps.children].forEach((x, i) => x.style.setProperty("--k", i));
  again.href = href;
  merci.style.setProperty("--cx", at.x + "px"); merci.style.setProperty("--cy", at.y + "px");
  merci.classList.remove("bye"); merci.scrollTop = 0;
  if (!merci.open) merci.showModal();
}
d.addEventListener("click", (e) => {
  const a = e.target.closest("a, button"); if (!a) return;
  if (a.dataset.n) return void tell({ e: a.dataset.n });
  if (a.hasAttribute("data-close")) return shut();
  if (a.hasAttribute("data-again")) return;
  const f = a.dataset.f || a.closest("[data-f]")?.dataset.f;
  if (f && (a.hasAttribute("data-dl") || a.hasAttribute("data-cta"))) { const r = a.getBoundingClientRect(); thanks(f, a.href, { x: e.clientX || r.left + r.width / 2, y: e.clientY || r.top + r.height / 2 }); }
});
function shut() { if (calm) return merci.close(); merci.classList.add("bye"); setTimeout(() => { merci.close(); merci.classList.remove("bye"); }, 300); }
merci.addEventListener("cancel", (e) => { e.preventDefault(); shut(); });
