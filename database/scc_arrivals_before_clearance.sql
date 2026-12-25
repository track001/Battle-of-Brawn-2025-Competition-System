alter table public.scc_checkin_roster add column arrived_at timestamptz;
do $upgrade$
declare body text;
begin
body:=pg_get_functiondef('public.scc_checkin_request(jsonb,text,text)'::regprocedure);
if strpos(body,$part$ if a='history' then$part$)=0 then raise exception 'Unexpected routine version'; end if;
body:=replace(body,$part$ if a='history' then$part$,$part$ if a='arrive' then
   select * into r from public.scc_checkin_roster where id=(p->>'id')::uuid and event_id=ev for update;
   if not found then return jsonb_build_object('error','Competitor not found. Refresh the roster.'); end if;
   if r.arrived_at is null and r.checked_in_at is null then
     if r.revision is distinct from (p->>'revision')::int then return jsonb_build_object('error','Another staff member changed this entry. Refresh the roster.'); end if;
     update public.scc_checkin_roster set arrived_at=clock_timestamp(),revision=revision+1,updated_by=actor,updated_at=clock_timestamp()
       where id=r.id returning * into r;
   end if;
   return jsonb_build_object('row',to_jsonb(r)-'updated_by');
 end if;
 if a='history' then$part$);
if strpos(body,$part$     checked_in_at=case when$part$)=0 then raise exception 'Unexpected routine version'; end if;
body:=replace(body,$part$     checked_in_at=case when$part$,$part$     arrived_at=case when (entry->>'checked_in')::boolean then coalesce(r.arrived_at,r.checked_in_at,clock_timestamp()) else r.arrived_at end,
     checked_in_at=case when$part$);
if strpos(body,$part$and sr.checked_in_at is null$part$)=0 then raise exception 'Unexpected routine version'; end if;
body:=replace(body,$part$and sr.checked_in_at is null$part$,$part$and sr.checked_in_at is null and sr.arrived_at is null$part$);
execute body;
body:=pg_get_functiondef('public.scc_log_checkin_edit()'::regprocedure);
if strpos(body,$part$'desk_note','desk_status']$part$)=0 then raise exception 'Unexpected routine version'; end if;
body:=replace(body,$part$'desk_note','desk_status']$part$,$part$'desk_note','desk_status','arrived_at']$part$);
execute body;
end $upgrade$;
