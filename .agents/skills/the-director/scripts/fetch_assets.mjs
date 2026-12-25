// Downloads free CC0 assets from Poly Haven (https://polyhaven.com, licence CC0) into public/.
// Not bundled inside the skill: run once per project.
//   node <skill>/scripts/fetch_assets.mjs                      (saves to ./public in cwd)
//   node <skill>/scripts/fetch_assets.mjs --out=./public       (saves to custom folder)
//   node <skill>/scripts/fetch_assets.mjs --only=rough_linen,spruit_sunrise
//   node <skill>/scripts/fetch_assets.mjs --dry-run            (list actions only)
//   node <skill>/scripts/fetch_assets.mjs --force              (re-download existing files)
// Total download: ~20 MB (three 2k HDRI skies + one 1k linen texture set).
import { mkdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : null;
};

const SKILL_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = opt("out") ? resolve(opt("out")) : join(process.cwd(), "public");
const FORCE = flag("force");
const DRY_RUN = flag("dry-run");
const ONLY = opt("only")
  ? opt("only")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
  : null;
const TIMEOUT_MS = Math.max(5000, Number(opt("timeout-ms") ?? 30000));
const RETRIES = Math.max(1, Number(opt("retries") ?? 3));

const PH = "https://dl.polyhaven.org/file/ph-assets";
const tex = (name, kind, as) => ({
  id: `${name}_${as}`,
  url: `${PH}/Textures/jpg/1k/${name}/${name}_${kind}_1k.jpg`,
  to: `tex/${name}_${as}_1k.jpg`,
  expect: "image/",
});
const sky = (name) => ({
  id: name,
  url: `${PH}/HDRIs/hdr/2k/${name}_2k.hdr`,
  to: `sky/${name}_2k.hdr`,
  expect: null, // servers vary between application/octet-stream and image/vnd.radiance
});

const ALL_ASSETS = [
  tex("rough_linen", "diff", "col"),
  tex("rough_linen", "nor_gl", "nor"),
  tex("rough_linen", "rough", "rough"),
  sky("kloppenheim_06_puresky"),
  sky("rogland_moonlit_night"),
  sky("spruit_sunrise"),
];

const ASSETS = ONLY
  ? ALL_ASSETS.filter((a) => ONLY.some((tok) => a.id.includes(tok) || a.to.includes(tok)))
  : ALL_ASSETS;

if (flag("help") || args.includes("-h")) {
  console.log(
    `fetch_assets.mjs: downloads ${ALL_ASSETS.length} CC0 files from Poly Haven into ${ROOT}\n` +
      `Options: --out=<dir>  --only=a,b  --force  --dry-run  --timeout-ms=30000  --retries=3\n` +
      ALL_ASSETS.map((a) => `  ${a.to}  <-  ${a.url}`).join("\n")
  );
  process.exit(0);
}

if (ROOT.startsWith(SKILL_DIR) && !flag("allow-in-skill")) {
  console.error(
    `Refusing to download into the skill directory (${ROOT}). Run from your project root or pass --out=./public.`
  );
  process.exit(2);
}

const exists = async (p) => {
  try {
    return (await stat(p)).size > 0;
  } catch {
    return false;
  }
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function downloadWithRetry(asset) {
  let lastErr;
  for (let attempt = 1; attempt <= RETRIES; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(asset.url, { signal: controller.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const ctype = (res.headers.get("content-type") || "").toLowerCase();
      if (ctype.includes("text/html")) {
        throw new Error(`Unexpected content-type: ${ctype}`);
      }
      if (asset.expect && ctype && !ctype.startsWith(asset.expect) && !ctype.includes("octet-stream")) {
        throw new Error(`Unexpected content-type: ${ctype} (expected ${asset.expect}*)`);
      }
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 1024) {
        throw new Error(`Response unexpectedly small (${buf.length} bytes)`);
      }
      return buf;
    } catch (e) {
      lastErr = e;
      if (attempt < RETRIES) {
        await sleep(500 * Math.pow(2, attempt - 1));
      }
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr;
}

if (ASSETS.length === 0) {
  console.error("No assets matched --only filter.");
  process.exit(1);
}

let failed = 0;
for (const a of ASSETS) {
  const dest = join(ROOT, a.to);
  if (!FORCE && (await exists(dest))) {
    console.log(`ok (already there)  ${a.to}`);
    continue;
  }
  if (DRY_RUN) {
    console.log(`[dry-run] would download  ${a.to}  ->  ${dest}`);
    continue;
  }
  const part = `${dest}.part`;
  try {
    const buf = await downloadWithRetry(a);
    await mkdir(dirname(dest), { recursive: true });
    await writeFile(part, buf);
    await rename(part, dest);
    console.log(`downloaded  ${a.to}  (${(buf.length / 1e6).toFixed(2)} MB)`);
  } catch (e) {
    failed++;
    await rm(part, { force: true }).catch(() => {});
    console.error(`FAILED  ${a.to}  ${e.message}  (manual: ${a.url})`);
  }
}
process.exit(failed ? 1 : 0);
