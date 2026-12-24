// The server part on Cloudflare. Pages and pictures never pass here (they are free and unlimited there); only /n does.
import { DurableObject } from "cloudflare:workers";
import { make } from "./core.mjs";
import { cloud } from "./store.mjs";

/** One object holds every number and every limit: exact, and nobody else's service sees them. */
export class Count extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.store = cloud(ctx.storage); this.handle = make(env, { store: this.store }); }
  fetch(req) { return this.handle(req); }
  alarm() { this.store.keep(); }
}
export default {
  async fetch(req, env) {
    const lost = () => env.FILES.fetch(new Request(new URL("/-", req.url))); // the page « not found », the same for every address
    if (new URL(req.url).pathname !== "/n") return /^(GET|HEAD)$/.test(req.method) ? env.FILES.fetch(req) : lost();
    const h = new Headers(req.headers); for (const k of [...h.keys()]) if (/^x-(vercel|real|forwarded)/.test(k)) h.delete(k);
    h.set("x-real-ip", h.get("cf-connecting-ip") || ""); h.set("x-vercel-ip-country", req.cf?.country || "");
    const a = await env.COUNT.get(env.COUNT.idFromName("n")).fetch(new Request(req, { headers: h, redirect: "manual" }));
    return a.status === 404 ? lost() : a;
  },
};
