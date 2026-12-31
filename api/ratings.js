// GET  /api/ratings               -> { enabled, ratings: { [entryId]: { average, votes } } }
// POST /api/ratings {id, rating}  -> { average, votes }
//
// One vote per browser per entry, tied to a random cookie. No account, IP
// address or other personal data is stored.
import { randomUUID } from "node:crypto";
import { getPool, hasDatabase } from "../lib/db/client.mjs";
import { listRatings, saveRating } from "../lib/db/lore.mjs";

const COOKIE = "lore_visitor";
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

function readVisitor(req) {
  const match = (req.headers.cookie ?? "").match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  return match && UUID.test(match[1]) ? match[1] : null;
}

export default async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  if (!hasDatabase) {
    res.setHeader("Cache-Control", "no-store");
    if (req.method === "GET") res.status(200).json({ enabled: false, ratings: {} });
    else res.status(503).json({ error: "Ratings need a database" });
    return;
  }

  try {
    if (req.method === "GET") {
      const ratings = await listRatings(getPool());
      res.setHeader("Cache-Control", "public, max-age=0, s-maxage=30, stale-while-revalidate=300");
      res.status(200).json({ enabled: true, ratings });
      return;
    }

    // Requiring JSON keeps other sites from posting votes with a plain form.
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
    const { id, rating } = body ?? {};
    if (typeof id !== "string" || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      res.status(400).json({ error: "Expected an entry id and a rating from 1 to 5" });
      return;
    }

    const visitorId = readVisitor(req) ?? randomUUID();
    const totals = await saveRating(getPool(), { entryId: id, visitorId, rating });
    if (!totals) {
      res.status(404).json({ error: "No such entry" });
      return;
    }
    res.setHeader("Set-Cookie", `${COOKIE}=${visitorId}; Path=/api; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax`);
    res.setHeader("Cache-Control", "no-store");
    res.status(200).json(totals);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Ratings are unavailable" });
  }
}
