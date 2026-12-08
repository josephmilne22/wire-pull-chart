// POST (header x-admin-key) {slug, pin, project, cables, issues, source}
// Creates the project, or updates its cable list if it exists. Field data already entered is kept,
// matched by wire number + from device + to device.
import { send, slugOk, slugify, getMeta, putMeta, hashPin, adminOk, cableKey } from "../lib/store.js";
const t = (v, n = 200) => String(v ?? "").trim().slice(0, n);
export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "POST only" });
  if (!adminOk(req)) { await new Promise(r => setTimeout(r, 1500)); return send(res, 401, { error: "Admin key is wrong or missing." }); }
  const b = req.body || {};
  const slug = slugify(b.slug || b.project?.projectName);
  if (!slugOk(slug)) return send(res, 400, { error: "Give the project a name." });
  if (!Array.isArray(b.cables) || !b.cables.length) return send(res, 400, { error: "No cables in this chart." });
  const prev = await getMeta(slug);
  const pinIn = t(b.pin, 12);
  if (!prev && !/^\d{4,8}$/.test(pinIn)) return send(res, 400, { error: "Set a 4 to 8 digit PIN for the techs." });
  if (pinIn && !/^\d{4,8}$/.test(pinIn)) return send(res, 400, { error: "The PIN must be 4 to 8 digits." });
  const seen = new Set();
  const cables = b.cables.slice(0, 5000).map(c => {
    const o = { id: t(c.id, 40), type: t(c.type, 60), fromRoom: t(c.fromRoom), fromDevice: t(c.fromDevice), fromConn: t(c.fromConn, 40),
      toRoom: t(c.toRoom), toDevice: t(c.toDevice), toConn: t(c.toConn, 40), note: t(c.note, 300), sheet: t(c.sheet, 40), prefab: !!c.prefab };
    o.k = cableKey(o); return o;
  }).filter(c => c.id && !seen.has(c.k) && seen.add(c.k));
  const p = b.project || {};
  const meta = {
    slug, project: { projectName: t(p.projectName) || slug, projectNumber: t(p.projectNumber, 60), client: t(p.client), site: t(p.site), pm: t(p.pm, 80), drawingRef: t(p.drawingRef, 300) },
    cables, issues: (Array.isArray(b.issues) ? b.issues : []).slice(0, 300).map(i => ({ kind: t(i.kind, 40), text: t(i.text, 600) })),
    source: t(b.source, 200), createdAt: prev?.createdAt || Date.now(), updatedAt: Date.now(), revision: (prev?.revision || 0) + 1,
    pin: pinIn ? hashPin(pinIn) : prev.pin
  };
  await putMeta(slug, meta);
  return send(res, 200, { slug, path: "/p/" + slug, revision: meta.revision, created: !prev, cables: cables.length });
}
