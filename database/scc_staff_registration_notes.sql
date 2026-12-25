alter table public.scc_checkin_roster add column desk_note text not null default '' check(length(desk_note)<=300), add column desk_status text not null default 'None' check(desk_status in ('None','Follow Up','Hold','Resolved'));
do $upgrade$
declare body text;
begin
body:=pg_get_functiondef('public.scc_checkin_request(jsonb,text,text)'::regprocedure);
if strpos(body,$part$shirt_eligibility,updated_by)$part$)=0 then raise exception 'Unexpected routine version'; end if;
body:=replace(body,$part$shirt_eligibility,updated_by)$part$,$part$shirt_eligibility,updated_by,desk_note,desk_status)$part$);
if strpos(body,$part$'By Date'),actor)$part$)=0 then raise exception 'Unexpected routine version'; end if;
body:=replace(body,$part$'By Date'),actor)$part$,$part$'By Date'),actor,case when a='add' then coalesce(entry->>'desk_note','') else '' end,case when a='add' then coalesce(entry->>'desk_status','None') else 'None' end)$part$);
if strpos(body,$part$     insert into public.scc_checkin_roster$part$)=0 then raise exception 'Unexpected routine version'; end if;
body:=replace(body,$part$     insert into public.scc_checkin_roster$part$,$part$     if a='add' and exists(select 1 from public.scc_checkin_roster where event_id=ev and lower(trim(name))=lower(trim(entry->>'name')) and round=entry->>'round') and not coalesce((entry->>'distinct_climber')::boolean,false) then
       return jsonb_build_object('error','Name already on the roster. Refresh and check the existing registration first.');
     end if;
     insert into public.scc_checkin_roster$part$);
if strpos(body,$part$   update public.scc_checkin_roster set name=$part$)=0 then raise exception 'Unexpected routine version'; end if;
body:=replace(body,$part$   update public.scc_checkin_roster set name=$part$,$part$   if trim(entry->>'name') is distinct from r.name and (r.checked_in_at is not null or coalesce((entry->>'checked_in')::boolean,false) or entry->>'waiver'='Verified') then
     return jsonb_build_object('error','Correct the name before check-in and recheck the climber’s waiver in RGP.');
   end if;
   if r.checked_in_at is null and coalesce((entry->>'checked_in')::boolean,false) and (coalesce(entry->>'desk_status',r.desk_status)='Hold' or (entry->>'round'='Citizens' and coalesce(trim(entry->>'division'),'')='')) then
     return jsonb_build_object('error','Resolve the hold and confirm the division before check-in.');
   end if;
   update public.scc_checkin_roster set desk_note=coalesce(entry->>'desk_note',r.desk_note),desk_status=coalesce(entry->>'desk_status',r.desk_status),name=$part$);
execute body;
body:=pg_get_functiondef('public.scc_log_checkin_edit()'::regprocedure);
if strpos(body,$part$'checked_in_at','name'$part$)=0 then raise exception 'Unexpected routine version'; end if;
body:=replace(body,$part$'checked_in_at','name'$part$,$part$'checked_in_at','name','desk_note','desk_status'$part$);
if strpos(body,$part$ if delta ? 'name'$part$)=0 then raise exception 'Unexpected routine version'; end if;
body:=replace(body,$part$ if delta ? 'name'$part$,$part$ if delta ? 'desk_note' then delta:=jsonb_set(delta,'{desk_note}','["Previous","Updated"]'); end if;
 if delta ? 'name'$part$);
execute body;
end $upgrade$;
