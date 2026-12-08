// POST {slug, changes:[{k,f,v,at,by}]} (header x-token) -> {state}
import { send, slugOk, getMeta, tokenOk, adminOk, applyChanges } from "../lib/store.js";
export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "POST only" });
  const { slug, changes } = req.body || {};
  if (!slugOk(slug) || !Array.isArray(changes)) return send(res, 400, { error: "Bad request" });
  const meta = await getMeta(slug);
  if (!meta) return send(res, 404, { error: "Project not found" });
  if (!adminOk(req) && !tokenOk(meta, req.headers["x-token"])) return send(res, 401, { error: "PIN needed" });
  const keys = new Set(meta.cables.map(c => c.k));
  const state = await applyChanges(slug, changes.slice(0, 2000), keys);
  return send(res, 200, { state });
}
