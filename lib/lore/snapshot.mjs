// The saved copy of the archive (snapshot.json). It seeds an empty database
// and keeps the site readable when the database is missing or unreachable.
import { readFileSync } from "node:fs";

export function readSnapshot() {
  return JSON.parse(readFileSync(new URL("./snapshot.json", import.meta.url), "utf8"));
}
