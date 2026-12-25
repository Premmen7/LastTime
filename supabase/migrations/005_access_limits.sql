-- Counts tries at the admin login, reports and title search across all Vercel
-- instances. Only hashes are stored, and rows are removed after a day.
create table if not exists lasttime.attempts (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('login','report','search')),
  ip text not null,
  visitor text,
  created timestamptz not null default now()
);
create index if not exists attempts_recent on lasttime.attempts(kind,created);
-- Holds a keyed hash of each session token, never the token itself.
create table if not exists lasttime.admin_sessions (
  token text primary key,
  expires timestamptz not null
);
revoke all on lasttime.attempts,lasttime.admin_sessions from public;
