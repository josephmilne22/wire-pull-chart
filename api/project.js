// GET ?slug=  (header x-token, or x-admin-key) -> {meta, state}
import { send, slugOk, getMeta, getState, tokenOk, adminOk, publicMeta } from "../lib/store.js";
export default async function handler(req, res) {
  const slug = String(req.query.slug || "");
  if (!slugOk(slug)) return send(res, 400, { error: "Bad project link" });
  const meta = await getMeta(slug);
  if (!meta) return send(res, 404, { error: "This project isn't in the field app yet." });
  if (!adminOk(req) && !tokenOk(meta, req.headers["x-token"])) return send(res, 401, { error: "PIN needed" });
  return send(res, 200, { meta: publicMeta(meta), state: await getState(slug) });
}
