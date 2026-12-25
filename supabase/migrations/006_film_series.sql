-- Film series share the show tables. They have no TVmaze entry.
alter table lasttime.show_sources alter column tvmaze_id drop not null;
alter table lasttime.show_sources add column if not exists kind text not null default 'show';
