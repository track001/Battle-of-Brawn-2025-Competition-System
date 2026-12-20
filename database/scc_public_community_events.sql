-- Public community board, append-only revisions. No member records.
create table public.scc_event_revisions (
 event_id uuid not null default gen_random_uuid(),
 revision integer not null check (revision > 0),
 title text not null check(char_length(btrim(title)) between 1 and 100),
 category text not null check(category in ('Community','Class','Competition','Other')),
 starts_on date check(starts_on between date '2000-01-01' and date '2100-12-31'),
 ends_on date check(ends_on between date '2000-01-01' and date '2100-12-31'),
 starts_at time,
 notes text not null default '' check(char_length(notes) <= 600),
 status text not null check(status in ('Scheduled','Tentative','Completed','Cancelled')),
 created_at timestamptz not null default now(),
 check(ends_on is null or (starts_on is not null and ends_on >= starts_on)),
 check(starts_at is null or starts_on is not null),
 primary key(event_id,revision)
);
create index scc_event_revisions_created_idx on public.scc_event_revisions(created_at);
alter table public.scc_event_revisions enable row level security;
revoke all on public.scc_event_revisions from public,anon,authenticated;
grant select on public.scc_event_revisions to anon,authenticated;
grant insert(event_id,revision,title,category,starts_on,ends_on,starts_at,notes,status) on public.scc_event_revisions to anon,authenticated;
create policy scc_events_public_read on public.scc_event_revisions for select to anon,authenticated using (true);
create policy scc_events_public_add_revision on public.scc_event_revisions for insert to anon,authenticated with check (true);

create function public.scc_event_revision_guard() returns trigger language plpgsql security invoker set search_path = '' as $$
declare latest integer;
begin
 -- Serialize writes and cap anonymous submission volume; no client timestamps.
 perform pg_catalog.pg_advisory_xact_lock(72900412);
 select max(revision) into latest from public.scc_event_revisions where event_id = new.event_id;
 if new.revision <> coalesce(latest,0) + 1 then
   raise exception 'The event changed. Refresh the board before editing.' using errcode='40001';
 end if;
 if current_user in ('anon','authenticated') and
 (select count(*) from public.scc_event_revisions where created_at >= statement_timestamp() - interval '1 minute') >= 12 then
   raise exception 'The board is busy. Please wait a minute and try again.';
 end if;
 if current_user in ('anon','authenticated') and
 (select count(*) from public.scc_event_revisions where created_at >= statement_timestamp() - interval '24 hours') >= 150 then
   raise exception 'The public board has reached its daily edit limit. Please try again later.';
 end if;
 new.created_at := statement_timestamp();
 new.title := btrim(new.title);
 return new;
end $$;
revoke all on function public.scc_event_revision_guard() from public,anon,authenticated;
create trigger scc_event_revision_guard before insert on public.scc_event_revisions for each row execute function public.scc_event_revision_guard();
create view public.scc_events_current with (security_invoker=true) as
 select distinct on(event_id) event_id,revision,title,category,starts_on,ends_on,starts_at,notes,status,created_at
 from public.scc_event_revisions order by event_id,revision desc;
revoke all on public.scc_events_current from public,anon,authenticated;
grant select on public.scc_events_current to anon,authenticated;
insert into public.scc_event_revisions(event_id,revision,title,category,starts_on,ends_on,notes,status) values
 ('3f4b412c-3423-468b-beca-6bc0e34f5311',1,'Battle of Brawn 2025','Competition','2025-10-24','2025-10-25','Competition archive is available under Battle of Brawn.','Completed'),
 ('3f4b412c-3423-468b-beca-6bc0e34f5312',1,'Battle of Brawn 2026','Competition','2026-11-06','2026-11-07','Published results, scorecards, and livestream are available under Battle of Brawn.','Completed');
