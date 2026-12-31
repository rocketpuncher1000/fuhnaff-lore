import { entryToRow, rowToEntry } from "../lore/normalize.mjs";

export async function listEntries(db) {
  const { rows } = await db.query(
    `select id, name, category, appears_in, image, short_description, long_description, details
       from lore_entries
      where not hidden
      order by array_position(array['character', 'place', 'movie', 'book', 'game'], category), position, name`,
  );
  return rows.map(rowToEntry);
}

const toJsonRows = (entries) => JSON.stringify(entries.map((e, position) => ({ ...entryToRow(e), position })));

const INSERT_ENTRIES = `
  insert into lore_entries
    (id, name, category, appears_in, image, short_description, long_description, details, position)
  select id, name, category,
         array(select jsonb_array_elements_text(appears_in)),
         image, short_description, long_description, details, position
    from jsonb_to_recordset($1::jsonb) as r(
      id text, name text, category text, appears_in jsonb, image text,
      short_description text, long_description text, details jsonb, position integer)`;

// Adds only what's missing; never touches a row that already exists.
export async function seedEntries(db, entries) {
  const { rowCount } = await db.query(`${INSERT_ENTRIES} on conflict (id) do nothing`, [toJsonRows(entries)]);
  return rowCount;
}

// Refreshes from the wiki. Never deletes, skips locked rows, and keeps the
// current image/text when the wiki comes back with a blank one.
export async function upsertEntries(db, entries) {
  const { rowCount } = await db.query(
    `${INSERT_ENTRIES}
     on conflict (id) do update set
       name = excluded.name,
       appears_in = excluded.appears_in,
       image = coalesce(nullif(excluded.image, ''), lore_entries.image),
       short_description = coalesce(nullif(excluded.short_description, ''), lore_entries.short_description),
       long_description = coalesce(nullif(excluded.long_description, ''), lore_entries.long_description),
       details = lore_entries.details || excluded.details,
       position = excluded.position,
       updated_at = now()
     where not lore_entries.locked`,
    [toJsonRows(entries)],
  );
  return rowCount;
}

export async function listRatings(db) {
  const { rows } = await db.query(
    `select entry_id, round(avg(rating), 1)::float as average, count(*)::int as votes
       from lore_ratings group by entry_id`,
  );
  return Object.fromEntries(rows.map((r) => [r.entry_id, { average: r.average, votes: r.votes }]));
}

// Returns the entry's new totals, or null when the entry doesn't exist.
export async function saveRating(db, { entryId, visitorId, rating }) {
  const { rowCount } = await db.query(
    `insert into lore_ratings (entry_id, visitor_id, rating)
     select id, $2, $3 from lore_entries where id = $1 and not hidden
     on conflict (entry_id, visitor_id) do update set rating = excluded.rating, updated_at = now()`,
    [entryId, visitorId, rating],
  );
  if (!rowCount) return null;
  const { rows } = await db.query(
    `select round(avg(rating), 1)::float as average, count(*)::int as votes from lore_ratings where entry_id = $1`,
    [entryId],
  );
  return rows[0];
}
