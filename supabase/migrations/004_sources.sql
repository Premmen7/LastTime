-- The existing catalogue remains usable by older builds during ingestion.
create table if not exists lasttime.show_sources (
  slug text primary key, tvmaze_id integer unique not null, name text not null,
  year integer, image text, wikipedia_title text, fandom_domain text,
  fandom_license text, fandom_license_url text, wiki_method text not null, fandom_method text not null,
  episodes jsonb not null, checked_at timestamptz not null default now(),
  coverage double precision not null default 0, issues jsonb not null default '[]',
  ready boolean not null default false
);
create table if not exists lasttime.episode_sources (
  slug text references lasttime.show_sources on delete cascade,
  season integer not null, episode integer not null,
  provider text check(provider in ('wikipedia_article','wikipedia_table','fandom')),
  title text not null, url text not null, revision bigint not null,
  license_name text not null, license_url text not null, plot text not null,
  words integer not null, fetched_at timestamptz not null default now(),
  primary key(slug,season,episode,provider)
);
create table if not exists lasttime.source_responses (
  key text primary key, host text not null, body bytea not null, fetched_at timestamptz not null default now()
);
create table if not exists lasttime.source_hosts (
  host text primary key, owner uuid not null, ready timestamptz not null
);
create table if not exists lasttime.ingests (
  id uuid primary key, tvmaze_id integer not null, ip text not null,
  created timestamptz not null default now(), expires timestamptz not null, slug text,
  stage text not null, progress text not null
);
create unique index if not exists one_active_ingest on lasttime.ingests(tvmaze_id) where stage='running';
create index if not exists recent_ingests on lasttime.ingests(created);
revoke all on lasttime.show_sources,lasttime.episode_sources,lasttime.source_responses,
  lasttime.source_hosts,lasttime.ingests from public;
-- Notes for newly discovered titles need no row in the old static catalogue.
alter table lasttime.episode_notes drop constraint if exists episode_notes_slug_fkey;
-- Attach licensing metadata to transient API payloads as well as to
-- the extracted plots. A missing or rejected siteinfo response has no plot.
alter table lasttime.source_responses add column if not exists license_name text;
alter table lasttime.source_responses add column if not exists license_url text;
update lasttime.source_responses set license_name='CC BY-SA 4.0',
  license_url='https://creativecommons.org/licenses/by-sa/4.0/'
  where host in ('api.tvmaze.com','en.wikipedia.org') and license_name is null;
update lasttime.source_responses set license_name='CC0 1.0',
  license_url='https://creativecommons.org/publicdomain/zero/1.0/'
  where host='www.wikidata.org' and license_name is null;
update lasttime.source_responses r set license_name=s.fandom_license,license_url=s.fandom_license_url
  from lasttime.show_sources s where r.host=s.fandom_domain||'.fandom.com' and r.license_name is null;
create index if not exists response_age on lasttime.source_responses(fetched_at);
