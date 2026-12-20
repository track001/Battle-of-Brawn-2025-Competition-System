create schema if not exists scc_private;
revoke all on schema scc_private from public;
grant usage on schema scc_private to authenticated;
create table scc_private.score_publishers (email text primary key);
insert into scc_private.score_publishers(email) values ('schwarztiana@gmail.com');
revoke all on scc_private.score_publishers from public, anon, authenticated;
create function scc_private.can_publish_scores() returns boolean language sql stable security definer set search_path = '' as $$
 select exists(select 1 from auth.users u join scc_private.score_publishers p on lower(u.email)=p.email where u.id=(select auth.uid()) and u.email_confirmed_at is not null and u.deleted_at is null)
$$;
revoke all on function scc_private.can_publish_scores() from public, anon;
grant execute on function scc_private.can_publish_scores() to authenticated;
create table public.scc_live_scoreboard (
 id text primary key check (id='current'),
 snapshot jsonb not null check (jsonb_typeof(snapshot)='object' and pg_column_size(snapshot)<=2000000),
 published boolean not null default false,
 updated_at timestamptz not null default now()
);
alter table public.scc_live_scoreboard enable row level security;
revoke all on public.scc_live_scoreboard from public, anon, authenticated;
grant select on public.scc_live_scoreboard to anon, authenticated;
grant insert,update on public.scc_live_scoreboard to authenticated;
create policy public_scoreboard_read on public.scc_live_scoreboard for select to anon,authenticated using (published and updated_at > now()-interval '24 hours');
create policy staff_scoreboard_read on public.scc_live_scoreboard for select to authenticated using ((select scc_private.can_publish_scores()));
create policy staff_scoreboard_insert on public.scc_live_scoreboard for insert to authenticated with check ((select scc_private.can_publish_scores()));
create policy staff_scoreboard_update on public.scc_live_scoreboard for update to authenticated using ((select scc_private.can_publish_scores())) with check ((select scc_private.can_publish_scores()));
create function scc_private.timestamp_scoreboard() returns trigger language plpgsql set search_path='' as $$ begin new.updated_at=now(); return new; end; $$;
create trigger scoreboard_touch before insert or update on public.scc_live_scoreboard for each row execute function scc_private.timestamp_scoreboard();