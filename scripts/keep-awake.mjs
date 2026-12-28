// Asks the database for something tiny a few times, so Supabase's free plan doesn't pause it.
// GitHub runs this three times a day (.github/workflows/keep-supabase-awake.yml).
// To run it yourself, from this folder: node scripts/keep-awake.mjs
import { readFileSync } from "node:fs";

const config = readFileSync(new URL("../docs/js/config.js", import.meta.url), "utf8");
const setting = (name) => config.match(new RegExp(`^\\s*window\\.${name}\\s*=\\s*["']([^"']*)["']`, "m"))?.[1].trim() ?? "";
const url = setting("SUPABASE_URL").replace(/\/+$/, "");
const key = setting("SUPABASE_KEY");

if (!url || !key) {
  console.log("Supabase isn't set up in docs/js/config.js yet, so there's nothing to keep awake.");
  process.exit(0);
}
if (key.startsWith("sb_secret_")) {
  console.error("docs/js/config.js holds a SECRET key, and everyone can read that file. Delete that key in Supabase now and use the publishable one.");
  process.exit(1);
}

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
async function ping() {
  const response = await fetch(`${url}/rest/v1/rpc/keep_awake`, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    body: "{}",
    signal: AbortSignal.timeout(20000),
  });
  const text = await response.text();
  if (!response.ok || text.trim() !== "true") throw new Error(`HTTP ${response.status}: ${text.slice(0, 200)}`);
}

for (let i = 1; i <= 3; i++) {
  for (let attempt = 1; ; attempt++) {
    try {
      await ping();
      console.log(`Request ${i} of 3: the database answered.`);
      break;
    } catch (error) {
      if (attempt === 3) {
        console.error(`The database didn't answer (${error.message}).`);
        console.error("If the project is paused, open it in the Supabase dashboard and resume it.");
        process.exit(1);
      }
      await wait(5000 * attempt);
    }
  }
  await wait(1000);
}
