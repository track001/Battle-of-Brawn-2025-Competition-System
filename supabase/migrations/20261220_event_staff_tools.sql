-- Event-specific staff links. No anonymous access to underlying tables or RPC.
create table public.scc_staff_rounds (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null,
 config jsonb not null,
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '7 days',
 closed boolean not null default false,
 clock jsonb not null
);
create index scc_staff_rounds_owner on public.scc_staff_rounds(owner_id,created_at desc);
create table public.scc_staff_links (
 id uuid primary key default gen_random_uuid(),
 round_id uuid not null references public.scc_staff_rounds(id),
 role text not null check(role in ('judge','timer')),
 pin_hash text not null,
 failures integer not null default 0,
 locked_until timestamptz,
 unique(round_id,role)
);
create table public.scc_staff_tokens (
 token_hash bytea primary key,
 link_id uuid not null references public.scc_staff_links(id),
 expires_at timestamptz not null default now()+interval '12 hours'
);
create index scc_staff_tokens_link on public.scc_staff_tokens(link_id);
create table public.scc_staff_competitors (
 id uuid primary key default gen_random_uuid(),
 round_id uuid not null references public.scc_staff_rounds(id),
 label text not null check(length(label) between 1 and 70),
 category text not null check(length(category) between 1 and 80),
 unique(round_id,label,category)
);
create table public.scc_staff_receipts (
 id uuid primary key,
 round_id uuid not null references public.scc_staff_rounds(id),
 competitor_id uuid not null references public.scc_staff_competitors(id),
 boulder integer not null check(boulder between 1 and 100),
 top integer not null check(top between 0 and 20),
 zone integer not null check(zone between 0 and 20),
 low integer not null check(low between 0 and 20),
 submitted_at timestamptz not null default clock_timestamp()
);
create index scc_staff_receipts_round on public.scc_staff_receipts(round_id,submitted_at desc);
alter table public.scc_staff_rounds enable row level security;
alter table public.scc_staff_links enable row level security;
alter table public.scc_staff_tokens enable row level security;
alter table public.scc_staff_competitors enable row level security;
alter table public.scc_staff_receipts enable row level security;
revoke all on public.scc_staff_rounds,public.scc_staff_links,public.scc_staff_tokens,public.scc_staff_competitors,public.scc_staff_receipts from public,anon,authenticated;
grant select,insert,update,delete on public.scc_staff_rounds,public.scc_staff_links,public.scc_staff_tokens,public.scc_staff_competitors,public.scc_staff_receipts to service_role;

-- Reuse the existing approved-publisher guard with the original authenticated JWT.
create function public.scc_event_manager_allowed() returns boolean
language sql stable security invoker set search_path='' as $$
 select scc_private.can_publish_scores()
$$;
revoke execute on function public.scc_event_manager_allowed() from public,anon,authenticated;
grant execute on function public.scc_event_manager_allowed() to authenticated;

create function public.scc_event_tools(p jsonb, manager_id uuid default null) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
 a text:=p->>'action'; r public.scc_staff_rounds%rowtype; l public.scc_staff_links%rowtype;
 c jsonb; v jsonb; cat text; nm text; pin text; tok text; rid uuid; new_id uuid; competitor uuid;
 role_name text; n integer; t integer; z integer; lo integer; lim integer;
 now_ms bigint:=floor(extract(epoch from clock_timestamp())*1000);
 remaining integer; duration_value integer; start_at bigint; end_at bigint; command text; rev integer;
begin
 if manager_id is not null then
   -- The Edge Function verifies this manager against the existing publisher allowlist before calling this service-only RPC.
   if a='list' then return jsonb_build_object('events',coalesce((select jsonb_agg(jsonb_build_object('id',id,'config',config,'closed',closed,'expiresAt',expires_at) order by created_at desc) from (select * from public.scc_staff_rounds where owner_id=manager_id order by created_at desc limit 50) q),'[]'::jsonb)); end if;
   if a='create' then
     c:=p->'config';
     if c is null or coalesce(length(trim(c->>'title')),0) not between 1 and 90 or coalesce(length(trim(c->>'round')),0) not between 1 and 60
       or coalesce(c->>'format','') not in ('redpoint','modified','ifsc2018','ifsc2025')
       or coalesce(c->>'count','') !~ '^[0-9]{1,3}$' or (c->>'count')::int not between 1 and 100
       or coalesce(c->>'attemptLimit','') !~ '^[0-9]{1,2}$' or (c->>'attemptLimit')::int not between 1 and 20
       or coalesce(c->>'duration','') !~ '^[0-9]{1,5}$' or (c->>'duration')::int not between 1 and 43200
       or coalesce(jsonb_typeof(c->'categories'),'')<>'array'
       or coalesce(jsonb_typeof(c->'twoZones'),'')<>'boolean'
       or coalesce(p->>'judgePin','') !~ '^[0-9]{6,8}$' or coalesce(p->>'timerPin','') !~ '^[0-9]{6,8}$'
       or p->>'judgePin'=p->>'timerPin' then return jsonb_build_object('error','Check the round, duration, attempt limit, and two distinct 6–8 digit PINs.'); end if;
     if jsonb_array_length(c->'categories') not between 1 and 30 or exists(select 1 from jsonb_array_elements(c->'categories') x where jsonb_typeof(x)<>'string' or length(trim(x#>>'{}')) not between 1 and 80) then return jsonb_build_object('error','Enter 1–30 valid categories.'); end if;
     perform pg_advisory_xact_lock(hashtextextended(manager_id::text,0));
     if (select count(*) from public.scc_staff_rounds where owner_id=manager_id and not closed and expires_at>now())>=10 then return jsonb_build_object('error','Close an older event before creating another.'); end if;
     c:=jsonb_build_object('title',trim(c->>'title'),'round',trim(c->>'round'),'format',c->>'format','count',(c->>'count')::int,'attemptLimit',(c->>'attemptLimit')::int,'duration',(c->>'duration')::int,'categories',c->'categories','twoZones',(c->>'twoZones')::boolean);
     duration_value:=(c->>'duration')::int;
     insert into public.scc_staff_rounds(owner_id,config,clock) values(manager_id,c,jsonb_build_object('duration',duration_value,'remaining',duration_value,'start',null,'end',null,'rev',0)) returning * into r;
     insert into public.scc_staff_links(round_id,role,pin_hash) values(r.id,'judge',extensions.crypt(p->>'judgePin',extensions.gen_salt('bf',8))),(r.id,'timer',extensions.crypt(p->>'timerPin',extensions.gen_salt('bf',8)));
   else
     select * into r from public.scc_staff_rounds where id=(p->>'event')::uuid and owner_id=manager_id for update;
     if not found then return jsonb_build_object('error','Event not found.'); end if;
     if a='close' then update public.scc_staff_rounds set closed=true where id=r.id returning * into r; end if;
     if a='add' then
       if r.closed or r.expires_at<=now() then return jsonb_build_object('error','Event closed or expired.'); end if;
       nm:=trim(coalesce(p->>'label','')); cat:=p->>'category';
       if length(nm) not between 1 and 70 or cat is null or not (r.config->'categories' ? cat) then return jsonb_build_object('error','Enter a display label and valid category.'); end if;
       if (select count(*) from public.scc_staff_competitors where round_id=r.id)>=500 then return jsonb_build_object('error','500 competitor limit reached.'); end if;
       insert into public.scc_staff_competitors(round_id,label,category) values(r.id,nm,cat) on conflict do nothing;
     elsif a not in ('get','close','receipts') then return jsonb_build_object('error','Unknown manager action.'); end if;
     if a='receipts' then
       return jsonb_build_object('receipts',coalesce((select jsonb_agg(to_jsonb(q) order by submitted_at desc,id desc) from (select x.id,x.competitor_id,x.boulder,x.top,x.zone,x.low,x.submitted_at,u.label,u.category from public.scc_staff_receipts x join public.scc_staff_competitors u on u.id=x.competitor_id where x.round_id=r.id order by x.submitted_at desc,x.id desc limit 10000) q),'[]'::jsonb));
     end if;
   end if;
   return jsonb_build_object('event',jsonb_build_object('id',r.id,'config',r.config,'closed',r.closed,'expiresAt',r.expires_at,'clock',r.clock),
    'links',(select jsonb_object_agg(role,id) from public.scc_staff_links where round_id=r.id),
    'roster',coalesce((select jsonb_agg(jsonb_build_object('id',id,'label',label,'category',category) order by category,label) from public.scc_staff_competitors where round_id=r.id),'[]'::jsonb));
 end if;
 -- Role links are opaque invitation IDs. A PIN unlocks a short-lived token for only that role.
 if a='login' then
   select * into l from public.scc_staff_links where id=(p->>'invite')::uuid and role=p->>'role' for update;
   if not found then return jsonb_build_object('error','Invalid or expired link.'); end if;
   select * into r from public.scc_staff_rounds where id=l.round_id;
   if r.closed or r.expires_at<=now() then return jsonb_build_object('error','Event closed or expired.'); end if;
   if l.locked_until>now() then return jsonb_build_object('error','Too many attempts. Try again in 10 minutes.'); end if;
   pin:=coalesce(p->>'pin','');
   if pin !~ '^[0-9]{6,8}$' or extensions.crypt(pin,l.pin_hash)<>l.pin_hash then
     n:=case when l.locked_until is not null and l.locked_until<=now() then 1 else l.failures+1 end;
     update public.scc_staff_links set failures=n,locked_until=case when n>=5 then now()+interval '10 minutes' else null end where id=l.id;
     return jsonb_build_object('error','Incorrect PIN.');
   end if;
   update public.scc_staff_links set failures=0,locked_until=null where id=l.id;
   delete from public.scc_staff_tokens where link_id=l.id and expires_at<=now();
   if (select count(*) from public.scc_staff_tokens where link_id=l.id)>=100 then return jsonb_build_object('error','Session limit reached. Contact the event manager.'); end if;
   tok:=encode(extensions.gen_random_bytes(32),'hex');
   insert into public.scc_staff_tokens(token_hash,link_id) values(extensions.digest(tok,'sha256'),l.id);
 else
   if coalesce(p->>'token','') !~ '^[a-f0-9]{64}$' then return jsonb_build_object('error','Sign in to this event link.'); end if;
   select k.* into l from public.scc_staff_tokens st join public.scc_staff_links k on k.id=st.link_id where st.token_hash=extensions.digest(p->>'token','sha256') and st.expires_at>now() and k.id=(p->>'invite')::uuid and k.role=p->>'role';
   if not found then return jsonb_build_object('error','Session expired. Sign in again.'); end if;
   select * into r from public.scc_staff_rounds where id=l.round_id for update;
   if r.closed or r.expires_at<=now() then return jsonb_build_object('error','Event closed or expired.'); end if;
   if a='submit' and l.role='judge' then
     lim:=(r.config->>'attemptLimit')::int;
     if coalesce(p->>'boulder','') !~ '^[0-9]{1,3}$' or coalesce(p->>'top','') !~ '^[0-9]{1,2}$' or coalesce(p->>'zone','') !~ '^[0-9]{1,2}$' or coalesce(p->>'low','') !~ '^[0-9]{1,2}$' then return jsonb_build_object('error','Use whole numbers only.'); end if;
     n:=(p->>'boulder')::int;t:=(p->>'top')::int;z:=(p->>'zone')::int;lo:=(p->>'low')::int; competitor:=(p->>'competitor')::uuid;new_id:=(p->>'requestId')::uuid;
     if n not between 1 and (r.config->>'count')::int or t not between 0 and lim or z not between 0 and lim or lo not between 0 and lim or (t>0 and z>t) or (z>0 and lo>z) or (t>0 and lo>t)
       or (r.config->>'format'='redpoint' and (z<>0 or lo<>0)) or (lo<>0 and not (r.config->>'format'='modified' and (r.config->>'twoZones')::boolean))
       or not exists(select 1 from public.scc_staff_competitors where id=competitor and round_id=r.id)
       then return jsonb_build_object('error','Check the competitor, boulder, and achievement attempts.'); end if;
     if (select count(*) from public.scc_staff_receipts where round_id=r.id)>=10000 then return jsonb_build_object('error','Round receipt limit reached. Contact the scoring manager.'); end if;
     insert into public.scc_staff_receipts(id,round_id,competitor_id,boulder,top,zone,low) values(new_id,r.id,competitor,n,t,z,lo) on conflict(id) do nothing;
     if not exists(select 1 from public.scc_staff_receipts where id=new_id and round_id=r.id and competitor_id=competitor and boulder=n and top=t and zone=z and low=lo) then return jsonb_build_object('error','Submission identifier already used. Refresh and try again.'); end if;
     return jsonb_build_object('receipt',new_id);
   elsif a='timer' and l.role='timer' then
     v:=r.clock; rev:=(v->>'rev')::int;
     if coalesce(p->>'rev','')<>rev::text then return jsonb_build_object('error','Clock changed on another device. Refresh the timer.'); end if;
     duration_value:=(v->>'duration')::int; remaining:=(v->>'remaining')::int; start_at:=(v->>'start')::bigint;end_at:=(v->>'end')::bigint;
     if end_at is not null then remaining:=greatest(0,ceil((end_at-greatest(now_ms,coalesce(start_at,now_ms)))/1000.0)::int); end if;
     command:=p->>'command';
     if command in ('start','start-now') then
       if remaining>0 and (end_at is null or end_at<=now_ms) then start_at:=now_ms+case when command='start' then 3000 else 0 end;end_at:=start_at+remaining*1000::bigint; end if;
     elsif command='pause' then start_at:=null;end_at:=null;
     elsif command='reset' then remaining:=duration_value;start_at:=null;end_at:=null;
     elsif command in ('plus','minus') then remaining:=least(43200,greatest(0,remaining+case when command='plus' then 10 else -10 end)); if end_at>now_ms and remaining>0 then end_at:=greatest(now_ms,coalesce(start_at,now_ms))+remaining*1000::bigint; else start_at:=null;end_at:=null; end if;
     elsif command='apply' then
       if coalesce(p->>'duration','') !~ '^[0-9]{1,5}$' or (p->>'duration')::int not between 1 and 43200 then return jsonb_build_object('error','Enter a valid duration between 1 second and 12 hours.'); end if;
       duration_value:=(p->>'duration')::int;remaining:=duration_value;start_at:=null;end_at:=null;
     else return jsonb_build_object('error','Unknown timer command.'); end if;
     update public.scc_staff_rounds set clock=jsonb_build_object('duration',duration_value,'remaining',remaining,'start',start_at,'end',end_at,'rev',rev+1) where id=r.id returning * into r;
   elsif a<>'get-role' then return jsonb_build_object('error','This link cannot perform that action.'); end if;
 end if;
 return jsonb_build_object('token',tok,'config',r.config,'clock',r.clock,'serverTime',floor(extract(epoch from clock_timestamp())*1000),'role',l.role,
  'roster',case when l.role='judge' then coalesce((select jsonb_agg(jsonb_build_object('id',id,'label',label,'category',category) order by category,label) from public.scc_staff_competitors where round_id=r.id),'[]'::jsonb) else '[]'::jsonb end);
exception when invalid_text_representation or numeric_value_out_of_range or check_violation or not_null_violation then return jsonb_build_object('error','Invalid request. Check the form and try again.');
end;
$$;
revoke execute on function public.scc_event_tools(jsonb,uuid) from public,anon,authenticated;
grant execute on function public.scc_event_tools(jsonb,uuid) to service_role;
