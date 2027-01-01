-- Safe to run repeatedly: scripts/db-setup.mjs applies this on every deploy.

create table if not exists lore_entries (
  id                text primary key,              -- e.g. character/circus-baby
  name              text not null,
  category          text not null check (category in ('character', 'place', 'movie', 'book', 'game')),
  appears_in        text[] not null default '{}',  -- game labels, e.g. {"FNaF 1","Help Wanted"}
  image             text not null default '',
  short_description text not null default '',
  long_description  text not null default '',
  details           jsonb not null default '{}',   -- debut game, location, author, release date...
  position          integer not null default 0,    -- display order
  locked            boolean not null default false, -- true: the wiki sync never overwrites this row
  hidden            boolean not null default false, -- true: not shown on the site
  updated_at        timestamptz not null default now()
);

create table if not exists lore_ratings (
  entry_id   text not null references lore_entries (id) on delete cascade,
  visitor_id uuid not null,
  rating     smallint not null check (rating between 1 and 5),
  updated_at timestamptz not null default now(),
  primary key (entry_id, visitor_id)
);

-- Minigame high scores: each browser's best, with no name.
create table if not exists game_scores (
  game       text not null,                        -- a key of GAMES in lib/games.mjs
  visitor_id uuid not null,
  score      integer not null check (score > 0),
  updated_at timestamptz not null default now(),
  primary key (game, visitor_id)
);
-- The public id of a score, which its browser remembers to recognise it.
-- visitor_id must stay private: it's what lets a browser change its score.
alter table game_scores add column if not exists entry_id uuid not null default gen_random_uuid();
-- Scores were signed with initials for a while. The column is no longer used.
alter table game_scores add column if not exists initials text;
alter table game_scores alter column initials drop not null;
create index if not exists game_scores_top on game_scores (game, score desc);
