// node secret.mjs [file] : makes the value of ZRK_SECRET for a code of your choice (typed, or given in the variable CODE).
// The value is written in a file, never on the screen. Neither the code nor the value goes into this folder's history.
import { randomBytes, scryptSync } from "node:crypto";
import fs from "node:fs";
import readline from "node:readline/promises";

let code = process.env.CODE || "";
if (!code) {
  const r = readline.createInterface({ input: process.stdin, output: process.stdout });
  code = (await r.question("Ton code (8 caractères au moins) : ")).trim();
  r.close();
}
if (code.length < 8) { console.error("Trop court : 8 caractères au moins."); process.exit(1); }
const key = randomBytes(32), file = process.argv[2] || ".env.local";
fs.writeFileSync(file, "ZRK_SECRET=" + key.toString("hex") + scryptSync(code, key, 32, { N: 32768, r: 8, p: 1, maxmem: 96 << 20 }).toString("hex") + "\n", { mode: 0o600 });
console.log("Écrit dans " + file + ". Colle cette ligne dans les variables de ton hébergeur, puis redéploie.");
