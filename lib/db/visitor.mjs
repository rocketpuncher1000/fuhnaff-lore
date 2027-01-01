// A random cookie that stands for one browser, so it gets one vote per entry
// and one high score per game. It says nothing else about the visitor.
import { randomUUID } from "node:crypto";

const COOKIE = "lore_visitor";
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

export function getVisitor(req) {
  const match = (req.headers.cookie ?? "").match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  return match && UUID.test(match[1]) ? match[1] : randomUUID();
}

export function rememberVisitor(res, visitorId) {
  res.setHeader("Set-Cookie", `${COOKIE}=${visitorId}; Path=/api; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax`);
}
