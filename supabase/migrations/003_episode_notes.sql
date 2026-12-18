-- Private server cache. A short lease coalesces simultaneous cold requests.
create table if not exists lasttime.episode_notes (
  slug text not null references lasttime.shows(slug),
  episode text not null,
  version text not null,
  digest text not null,
  notes jsonb,
  owner uuid,
  expires timestamptz,
  primary key(slug, episode, version, digest)
);
revoke all on lasttime.episode_notes from public;
