-- Each admission already has a unique id, cache key, start time and lease.
-- Keep a single record for both quota accounting and the background job.
alter table lasttime.reservations
  add column if not exists stage text not null default 'complete'
    check (stage in ('reading','writing','checking','complete','failed')),
  add column if not exists failure text,
  add column if not exists finished timestamptz,
  add column if not exists diagnostics jsonb not null default '[]'::jsonb;

-- Existing paid failures still count toward daily spend, never hourly quota.
update lasttime.reservations r set stage='failed',failure='legacy'
  from lasttime.costs c where r.id=c.id and c.status='failed' and r.stage='complete';
