-- Isolated staff-only operational records. No public/anonymous/authenticated Data API access.
create table public.scc_checkin_access (
 google_sub text primary key check(length(google_sub) between 1 and 255),
 email text not null check(length(email) between 3 and 254),
 status text not null default 'pending' check(status in ('pending','approved','revoked')),
 requested_at timestamptz not null default now(),
 decided_at timestamptz
);
create table public.scc_checkin_events (
 id uuid primary key default gen_random_uuid(),
 title text not null check(length(trim(title)) between 1 and 100),
 shirt_cutoff date,
 spectator_fee numeric(6,2) not null default 5 check(spectator_fee between 0 and 1000),
 ascl_finals text not null default 'confirm' check(ascl_finals in ('confirm','free','paid')),
 created_at timestamptz not null default now()
);
create table public.scc_checkin_roster (
 id uuid primary key default gen_random_uuid(),
 event_id uuid not null references public.scc_checkin_events(id),
 source_key text not null check(length(source_key) between 1 and 500),
 name text not null check(length(trim(name)) between 1 and 120),
 round text not null check(round in ('Citizens','Open','ASCL Only')),
 gender text not null default '' check(length(gender)<=40),
 division text not null default '' check(length(division)<=80),
 session text not null default '' check(length(session)<=80),
 age_group text not null default 'Unknown' check(age_group in ('Unknown','Under 18','18+')),
 ascl text not null default 'Unknown' check(ascl in ('Unknown','No','Yes')),
 registered_on date,
 shirt_size text not null default '' check(length(shirt_size)<=30),
 shirt_eligibility text not null default 'By Date' check(shirt_eligibility in ('By Date','Eligible','Not Eligible')),
 shirt_received boolean not null default false,
 waiver text not null default 'Unverified' check(waiver in ('Unverified','Verified','Missing','Expired')),
 wristband boolean not null default false,
 checked_in_at timestamptz,
 revision integer not null default 0,
 updated_at timestamptz not null default now(),
 updated_by text,
 unique(event_id,source_key),
 check(checked_in_at is null or waiver='Verified')
);
create index scc_checkin_roster_event_name on public.scc_checkin_roster(event_id,name);
alter table public.scc_checkin_access enable row level security;
alter table public.scc_checkin_events enable row level security;
alter table public.scc_checkin_roster enable row level security;
revoke all on public.scc_checkin_access,public.scc_checkin_events,public.scc_checkin_roster from public,anon,authenticated;
grant select,insert,update on public.scc_checkin_access,public.scc_checkin_events,public.scc_checkin_roster to service_role;

-- Called only by the Edge Function after verifying Google's signed identity token.
-- Never expose the service key to the client, nor accept client-supplied identity.
create function public.scc_checkin_request(p jsonb, google_sub text, verified_email text) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
 a text:=p->>'action'; admin boolean:=lower(verified_email)='schwarztiana@gmail.com';
 actor text:=google_sub; state text; ev uuid; r public.scc_checkin_roster%rowtype;
 entry jsonb; n int; added int:=0; updated int:=0; cfg public.scc_checkin_events%rowtype;
begin
 if actor is null or length(actor) not between 1 and 255 or verified_email is null or length(verified_email) not between 3 and 254 then
   return jsonb_build_object('error','Verified Google account required.');
 end if;
 select status into state from public.scc_checkin_access where scc_checkin_access.google_sub=actor;
 if a='request' and not admin then
   insert into public.scc_checkin_access(google_sub,email) values(actor,lower(verified_email)) on conflict do nothing;
   select status into state from public.scc_checkin_access where scc_checkin_access.google_sub=actor;
 end if;
 if a in ('status','request') then
   return jsonb_build_object('role',case when admin then 'admin' when state='approved' then 'staff' else coalesce(state,'none') end);
 end if;
 if not admin and state is distinct from 'approved' then return jsonb_build_object('error','Check-in access requires Ti’s approval.'); end if;
 if a='access-list' or a='access-set' then
   if not admin then return jsonb_build_object('error','Only Ti can manage access.'); end if;
   if a='access-set' then
     if coalesce(p->>'status','') not in ('approved','revoked') then return jsonb_build_object('error','Invalid access decision.'); end if;
     update public.scc_checkin_access set status=p->>'status',decided_at=now() where scc_checkin_access.google_sub=p->>'subject';
     if not found then return jsonb_build_object('error','Request not found.'); end if;
   end if;
   return jsonb_build_object('requests',coalesce((select jsonb_agg(to_jsonb(q) order by requested_at desc) from (select * from public.scc_checkin_access order by requested_at desc limit 500) q),'[]'::jsonb));
 end if;
 if a='events' then
   return jsonb_build_object('events',coalesce((select jsonb_agg(to_jsonb(q) order by created_at desc) from (select * from public.scc_checkin_events order by created_at desc limit 100) q),'[]'::jsonb));
 end if;
 if a='create-event' then
   if not admin then return jsonb_build_object('error','Only Ti can create events.'); end if;
   insert into public.scc_checkin_events(title,shirt_cutoff,spectator_fee,ascl_finals)
   values(trim(p->>'title'),nullif(p->>'shirt_cutoff','')::date,(p->>'spectator_fee')::numeric,p->>'ascl_finals') returning * into cfg;
   return jsonb_build_object('event',to_jsonb(cfg));
 end if;
 ev:=(p->>'event')::uuid;
 select * into cfg from public.scc_checkin_events where id=ev;
 if not found then return jsonb_build_object('error','Select an event.'); end if;
 if a='settings' then
   if not admin then return jsonb_build_object('error','Only Ti can change event settings.'); end if;
   update public.scc_checkin_events set title=trim(p->>'title'),shirt_cutoff=nullif(p->>'shirt_cutoff','')::date,spectator_fee=(p->>'spectator_fee')::numeric,ascl_finals=p->>'ascl_finals' where id=ev returning * into cfg;
   return jsonb_build_object('event',to_jsonb(cfg));
 end if;
 if a='roster' then
   return jsonb_build_object('event',to_jsonb(cfg),'rows',coalesce((select jsonb_agg(to_jsonb(q)-'updated_by' order by name,id) from (select * from public.scc_checkin_roster where event_id=ev order by name,id limit 3000) q),'[]'::jsonb));
 end if;
 if a in ('import','add') then
   if a='import' and not admin then return jsonb_build_object('error','Only Ti can import a roster.'); end if;
   if jsonb_typeof(p->'rows') is distinct from 'array' then return jsonb_build_object('error','Invalid rows.'); end if;
   n:=jsonb_array_length(p->'rows');
   if n not between 1 and (case when a='add' then 1 else 1000 end) then return jsonb_build_object('error','Import up to 1,000 rows at a time.'); end if;
   perform pg_advisory_xact_lock(hashtextextended(ev::text,0));
   if (select count(*) from public.scc_checkin_roster where event_id=ev)+n>3000 then return jsonb_build_object('error','Roster limit reached.'); end if;
   for entry in select * from jsonb_array_elements(p->'rows') loop
     insert into public.scc_checkin_roster(event_id,source_key,name,round,gender,division,session,age_group,ascl,registered_on,shirt_size,shirt_eligibility,updated_by)
     values(ev,entry->>'source_key',trim(entry->>'name'),entry->>'round',coalesce(entry->>'gender',''),coalesce(entry->>'division',''),coalesce(entry->>'session',''),coalesce(entry->>'age_group','Unknown'),
       case when entry->>'round'='ASCL Only' then 'Yes' else coalesce(entry->>'ascl','Unknown') end,
       nullif(entry->>'registered_on','')::date,coalesce(entry->>'shirt_size',''),coalesce(entry->>'shirt_eligibility','By Date'),actor)
     on conflict(event_id,source_key) do nothing;
     get diagnostics updated = row_count; added:=added+updated;
   end loop;
   return jsonb_build_object('added',added,'skipped',n-added);
 end if;
 if a='waiver-batch' then
   if not admin then return jsonb_build_object('error','Only Ti can verify a batch from SQL or another trusted source.'); end if;
   if jsonb_typeof(p->'rows') is distinct from 'array' then return jsonb_build_object('error','Invalid waiver batch.'); end if;
   n:=jsonb_array_length(p->'rows');
   if n not between 1 and 1000 then return jsonb_build_object('error','Verify up to 1,000 rows at a time.'); end if;
   for entry in select * from jsonb_array_elements(p->'rows') loop
     update public.scc_checkin_roster set waiver='Verified',revision=revision+1,updated_by=actor,updated_at=clock_timestamp()
       where event_id=ev and id=(entry->>'id')::uuid and revision=(entry->>'revision')::integer and waiver<>'Verified';
     get diagnostics updated = row_count; added:=added+updated;
   end loop;
   return jsonb_build_object('added',added,'skipped',n-added);
 end if;
 if a='save' then
   entry:=p->'row';
   select * into r from public.scc_checkin_roster where event_id=ev and id=(entry->>'id')::uuid for update;
   if not found then return jsonb_build_object('error','Competitor not found.'); end if;
   if (entry->>'revision')::int is distinct from r.revision then return jsonb_build_object('error','Another staff member changed this entry. Refresh before saving.'); end if;
   if coalesce((entry->>'checked_in')::boolean,false) and coalesce(entry->>'waiver','')<>'Verified' then return jsonb_build_object('error','Verify the waiver before checking in.'); end if;
   if coalesce((entry->>'checked_in')::boolean,false) and entry->>'round'='Citizens' and length(trim(coalesce(entry->>'session','')))=0 then return jsonb_build_object('error','Confirm the Citizens wave before checking in.'); end if;
   if coalesce((entry->>'checked_in')::boolean,false) and (entry->>'age_group'='Unknown' or (entry->>'age_group'='Under 18' and entry->>'round'<>'ASCL Only' and entry->>'ascl'='Unknown')) then return jsonb_build_object('error','Confirm age group and ASCL participation before checking in.'); end if;
   update public.scc_checkin_roster set name=trim(entry->>'name'),round=entry->>'round',gender=entry->>'gender',division=entry->>'division',session=entry->>'session',age_group=entry->>'age_group',
     ascl=case when entry->>'round'='ASCL Only' then 'Yes' else entry->>'ascl' end,registered_on=nullif(entry->>'registered_on','')::date,
     shirt_size=entry->>'shirt_size',shirt_eligibility=entry->>'shirt_eligibility',shirt_received=(entry->>'shirt_received')::boolean,
     waiver=entry->>'waiver',wristband=(entry->>'wristband')::boolean,
     checked_in_at=case when (entry->>'checked_in')::boolean then coalesce(r.checked_in_at,clock_timestamp()) else null end,
     revision=r.revision+1,updated_at=clock_timestamp(),updated_by=actor
   where id=r.id returning * into r;
   return jsonb_build_object('row',to_jsonb(r)-'updated_by');
 end if;
 return jsonb_build_object('error','Unknown check-in action.');
exception when check_violation or not_null_violation or invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
 return jsonb_build_object('error','Check the required fields, dates, and allowed values.');
end;
$$;
revoke execute on function public.scc_checkin_request(jsonb,text,text) from public,anon,authenticated;
grant execute on function public.scc_checkin_request(jsonb,text,text) to service_role;
