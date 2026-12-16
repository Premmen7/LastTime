-- Run inside the setup transaction. This schema stays outside the public Data API.
create schema if not exists lasttime;
revoke all on schema lasttime from public;
create table if not exists lasttime.shows (
  slug text primary key,
  seasons integer not null check (seasons > 0),
  episodes jsonb not null,
  audit jsonb not null,
  coverage numeric not null check (coverage between 0.8 and 1)
);
create table if not exists lasttime.recaps (
  cache_key text primary key,
  created timestamptz not null default now(),
  document jsonb not null
);
create table if not exists lasttime.reports (
  id text primary key,
  cache_key text not null references lasttime.recaps,
  created timestamptz not null default now(),
  reason text not null check (reason in ('spoiler','mistake')),
  note text not null check (length(note) <= 1000)
);
create table if not exists lasttime.costs (
  id text primary key,
  cache_key text not null,
  created timestamptz not null,
  usd numeric(16,9) not null check (usd >= 0),
  status text not null check (status in ('pending','complete','failed'))
);
create index if not exists costs_created on lasttime.costs(created);
-- Each reservation counts once toward the three limits. A lease also prevents
-- different serverless invocations from paying for the same generation.
create table if not exists lasttime.reservations (
  id text primary key,
  created timestamptz not null default now(),
  visitor text not null,
  ip text not null,
  cache_key text,
  lease_until timestamptz
);
revoke all on all tables in schema lasttime from public;
