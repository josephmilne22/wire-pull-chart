// Storage and auth helpers shared by the API routes.
// Each project lives under projects/<slug>/ in Vercel Blob:
//   meta-*.json   project info, PIN hash and the cable list (rewritten when Claude pushes a revision)
//   state-*.json  everything the techs fill in, merged field by field (last edit wins)
// Every write gets a new random-suffix URL, so reads never hit a stale CDN copy.
import { put, list, del } from "@vercel/blob";
import crypto from "node:crypto";

export const FIELDS = ["pulled", "pullDate", "pulledBy", "term", "result", "testedBy", "testDate", "notes", "built", "builtBy"];
const LIMITS = { notes: 2000 };

export const send = (res, code, body) => { res.status(code).setHeader("Cache-Control", "no-store"); res.json(body); };
export const slugOk = s => typeof s === "string" && /^[a-z0-9][a-z0-9-]{1,60}$/.test(s);
export const slugify = s => String(s || "").toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").replace(/[\s_]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
export const cableKey = c => crypto.createHash("sha1").update([c.id, c.fromDevice, c.toDevice].join("|").toLowerCase()).digest("hex").slice(0, 12);

async function listAll(prefix) {
  const out = []; let cursor;
  do { const r = await list({ prefix, cursor, limit: 1000 }); out.push(...r.blobs); cursor = r.hasMore ? r.cursor : undefined; } while (cursor);
  return out.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
}
async function readJSON(url) { const r = await fetch(url, { cache: "no-store" }); if (!r.ok) throw new Error("blob read " + r.status); return r.json(); }
async function writeJSON(path, obj) {
  return put(path, JSON.stringify(obj), { access: "public", addRandomSuffix: true, contentType: "application/json", cacheControlMaxAge: 31536000 });
}
async function prune(prefix, keep) {
  const all = await listAll(prefix); const old = all.slice(keep).map(b => b.url);
  if (old.length) await del(old).catch(() => {});
}

export async function getMeta(slug) {
  const b = (await listAll(`projects/${slug}/meta-`))[0]; return b ? readJSON(b.url) : null;
}
export async function putMeta(slug, meta) { await writeJSON(`projects/${slug}/meta-.json`, meta); await prune(`projects/${slug}/meta-`, 3); }

export async function getState(slug) {
  const b = (await listAll(`projects/${slug}/state-`))[0];
  return b ? readJSON(b.url) : { version: 0, rows: {} };
}

/* Merge changes [{k, f, v, at, by}] into the newest state and save it. Returns the merged state.
   Two saves that race can drop one side; clients keep every change queued until a later read shows it,
   then send it again, so nothing typed in the field is lost. */
export async function applyChanges(slug, changes, validKeys) {
  const st = await getState(slug); const now = Date.now(); let n = 0;
  for (const c of changes) {
    if (!c || !validKeys.has(c.k) || !FIELDS.includes(c.f)) continue;
    let v = c.v == null ? "" : String(c.v).slice(0, LIMITS[c.f] || 120);
    const at = Math.min(Number(c.at) || now, now);
    const row = st.rows[c.k] || (st.rows[c.k] = {});
    const cur = row[c.f];
    if (cur && cur.at >= at) continue;
    row[c.f] = { v, at, by: String(c.by || "").slice(0, 60) }; n++;
  }
  if (n) { st.version = (st.version || 0) + 1; st.savedAt = now; await writeJSON(`projects/${slug}/state-.json`, st); await prune(`projects/${slug}/state-`, 5); }
  return st;
}

export async function listProjects() {
  const r = await list({ prefix: "projects/", mode: "folded", limit: 1000 });
  return (r.folders || []).map(f => f.replace(/^projects\//, "").replace(/\/$/, ""));
}
export async function deleteProject(slug) {
  const all = await listAll(`projects/${slug}/`); if (all.length) await del(all.map(b => b.url));
}

/* PINs and tokens */
export function hashPin(pin, salt = crypto.randomBytes(12).toString("hex")) {
  return { salt, hash: crypto.scryptSync(String(pin), salt, 32).toString("hex") };
}
export function pinMatches(meta, pin) {
  if (!meta?.pin) return false;
  const h = crypto.scryptSync(String(pin), meta.pin.salt, 32);
  return crypto.timingSafeEqual(h, Buffer.from(meta.pin.hash, "hex"));
}
const secret = () => process.env.TOKEN_SECRET || process.env.ADMIN_KEY || "dev";
export const tokenFor = meta => crypto.createHmac("sha256", secret()).update(meta.slug + ":" + meta.pin.hash).digest("base64url");
export function tokenOk(meta, token) {
  if (!meta || !token) return false;
  const a = Buffer.from(tokenFor(meta)), b = Buffer.from(String(token));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
export function adminOk(req) {
  const k = String(req.headers["x-admin-key"] || ""), real = process.env.ADMIN_KEY || "";
  if (!real || !k) return false;
  const a = crypto.createHash("sha256").update(k).digest(), b = crypto.createHash("sha256").update(real).digest();
  return crypto.timingSafeEqual(a, b);
}
export const publicMeta = m => { const { pin, ...rest } = m; return rest; };
