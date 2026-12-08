// POST {slug, pin} -> {token}. A wrong PIN waits a moment before answering, to slow guessing.
import { send, slugOk, getMeta, pinMatches, tokenFor, adminOk } from "../lib/store.js";
export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "POST only" });
  const { slug, pin } = req.body || {};
  if (!slugOk(slug)) return send(res, 400, { error: "Bad project link" });
  const meta = await getMeta(slug);
  if (!meta) return send(res, 404, { error: "This project isn't in the field app yet." });
  if (adminOk(req) || pinMatches(meta, pin)) return send(res, 200, { token: tokenFor(meta) });
  await new Promise(r => setTimeout(r, 1200));
  return send(res, 401, { error: "That PIN doesn't match this project." });
}
