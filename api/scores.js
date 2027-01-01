// GET  /api/scores                          -> { enabled, scores: { [game]: [{ initials, score }] } }
// POST /api/scores {game, initials, score}  -> { scores }
//
// One score per browser per game, its best. No account, IP address or other
// personal data is stored.
import { getPool, hasDatabase } from "../lib/db/client.mjs";
import { listScores, saveScore } from "../lib/db/scores.mjs";
import { getVisitor, rememberVisitor } from "../lib/db/visitor.mjs";
import { cleanInitials, isValidScore } from "../lib/games.mjs";

export default async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  if (!hasDatabase) {
    res.setHeader("Cache-Control", "no-store");
    if (req.method === "GET") res.status(200).json({ enabled: false, scores: {} });
    else res.status(503).json({ error: "High scores need a database" });
    return;
  }

  try {
    if (req.method === "GET") {
      const scores = await listScores(getPool());
      res.setHeader("Cache-Control", "public, max-age=0, s-maxage=15, stale-while-revalidate=300");
      res.status(200).json({ enabled: true, scores });
      return;
    }

    // Requiring JSON keeps other sites from posting scores with a plain form.
    if (!(req.headers["content-type"] ?? "").startsWith("application/json")) {
      res.status(415).json({ error: "Send JSON" });
      return;
    }
    let body;
    try {
      body = req.body; // Vercel parses lazily and throws on malformed JSON
    } catch {
      body = null;
    }
    const { game, score } = body ?? {};
    const initials = cleanInitials(body?.initials);
    if (!initials || !isValidScore(game, score)) {
      res.status(400).json({ error: initials ? "That score can't be right" : "Pick other initials" });
      return;
    }

    const visitorId = getVisitor(req);
    await saveScore(getPool(), { game, visitorId, initials, score });
    rememberVisitor(res, visitorId);
    res.setHeader("Cache-Control", "no-store");
    res.status(200).json({ scores: await listScores(getPool()) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "High scores are unavailable" });
  }
}
