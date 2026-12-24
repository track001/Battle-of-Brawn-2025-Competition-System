create table public.scc_hub_daily (
 day date not null, page text not null check(page in ('home','desk','share','staff','community','drawer','mysql','onboarding','competition','brawn2025','brawn2026','competition-builder','scorecard','scoring-desk','event-links','check-in','friday-team','routesetting','timer','finals','raffle','judge','event-timer','tv','admin')),
 views bigint not null default 0, seconds bigint not null default 0, logins bigint not null default 0,
 primary key(day,page)
);
alter table public.scc_hub_daily enable row level security;
revoke all on public.scc_hub_daily from public, anon, authenticated;
grant select,insert,update on public.scc_hub_daily to service_role;

create function public.scc_count_usage(p_page text,p_kind text,p_seconds int) returns void
language plpgsql security invoker set search_path='' as $$
begin
 if p_kind not in ('view','time','login') or p_seconds not between 0 and 60 or (p_kind <> 'time' and p_seconds<>0) then raise exception 'Invalid counter'; end if;
 insert into public.scc_hub_daily as d(day,page,views,seconds,logins)
 values ((now() at time zone 'America/Denver')::date,p_page,(p_kind='view')::int,p_seconds,(p_kind='login')::int)
 on conflict(day,page) do update set views=d.views+excluded.views,seconds=d.seconds+excluded.seconds,logins=d.logins+excluded.logins;
end $$;
revoke all on function public.scc_count_usage(text,text,int) from public,anon,authenticated;
grant execute on function public.scc_count_usage(text,text,int) to service_role;
create function public.scc_usage_report(p_days int) returns setof public.scc_hub_daily language sql stable security invoker set search_path='' as $$
 select * from public.scc_hub_daily where day >= (now() at time zone 'America/Denver')::date - (least(30,greatest(1,p_days))-1) order by day desc,page;
$$;
revoke all on function public.scc_usage_report(int) from public,anon,authenticated;
grant execute on function public.scc_usage_report(int) to service_role;