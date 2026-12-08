// Admin (header x-admin-key).
// GET -> every project with progress. POST {slug, pin} -> change a project's PIN. DELETE ?slug= -> remove a project.
import { send, slugOk, adminOk, listProjects, getMeta, putMeta, getState, deleteProject, hashPin } from "../../lib/store.js";
const done = (row, f) => row && row[f] && row[f].v;
export default async function handler(req, res) {
  if (!adminOk(req)) { await new Promise(r => setTimeout(r, 1500)); return send(res, 401, { error: "Admin key is wrong or missing." }); }
  if (req.method === "GET") {
    const slugs = await listProjects();
    const out = await Promise.all(slugs.map(async slug => {
      const m = await getMeta(slug); if (!m) return null;
      const st = await getState(slug); const rows = st.rows || {}; const n = m.cables.length;
      const pull = m.cables.filter(c => !c.prefab);
      const cnt = (list, f, ok) => list.filter(c => ok(rows[c.k]?.[f]?.v)).length;
      return { slug, name: m.project.projectName, number: m.project.projectNumber, cables: n, revision: m.revision, updatedAt: m.updatedAt, savedAt: st.savedAt || null,
        pulled: cnt(pull, "pulled", v => v === "Y"), terminated: cnt(pull, "term", v => v === "Y"),
        passed: cnt(m.cables, "result", v => v === "Pass" || v === "Pass*"), failed: cnt(m.cables, "result", v => v === "Fail"), toPull: pull.length };
    }));
    return send(res, 200, { projects: out.filter(Boolean).sort((a, b) => (b.savedAt || b.updatedAt) - (a.savedAt || a.updatedAt)) });
  }
  if (req.method === "POST") {
    const { slug, pin } = req.body || {};
    if (!slugOk(slug) || !/^\d{4,8}$/.test(String(pin || ""))) return send(res, 400, { error: "Give a 4 to 8 digit PIN." });
    const m = await getMeta(slug); if (!m) return send(res, 404, { error: "Not found" });
    m.pin = hashPin(pin); m.updatedAt = Date.now(); await putMeta(slug, m);
    return send(res, 200, { ok: true });
  }
  if (req.method === "DELETE") {
    const slug = String(req.query.slug || ""); if (!slugOk(slug)) return send(res, 400, { error: "Bad slug" });
    await deleteProject(slug); return send(res, 200, { ok: true });
  }
  return send(res, 405, { error: "Method not allowed" });
}
