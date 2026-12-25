create extension if not exists pg_cron;
create table public.scc_hub_visits(
 id uuid primary key, at_time timestamptz not null default clock_timestamp(),
 page text not null check(page<>'admin'), kind text not null check(kind in ('view','login')),
 address inet, seconds integer not null default 0
);
create index scc_hub_visits_time on public.scc_hub_visits(at_time desc);
create table public.scc_hub_networks(
 label text primary key check(label in ('SCC','My Home')),
 fingerprint bytea unique not null, marked_at timestamptz not null default now()
);
alter table public.scc_hub_networks enable row level security;
alter table public.scc_hub_visits enable row level security;
revoke all on public.scc_hub_visits,public.scc_hub_networks from public,anon,authenticated;
grant select,insert,update on public.scc_hub_visits to service_role;
grant select,insert,delete on public.scc_hub_networks to service_role;
create or replace function public.scc_usage_report(p_days int) returns setof public.scc_hub_daily language sql stable security invoker set search_path='' as $$
 select * from public.scc_hub_daily where page<>'admin' and day >= (now() at time zone 'America/Denver')::date - (least(30,greatest(1,p_days))-1) order by day desc,page;
$$;
create function public.scc_record_usage(p_page text,p_kind text,p_seconds int,p_visit uuid,p_ip text) returns void
language plpgsql security invoker set search_path='' as $$
declare addr inet;
begin
 if p_page='admin' then return;end if;
 perform public.scc_count_usage(p_page,p_kind,p_seconds);
 if p_visit is null then return;end if;
 begin addr:=p_ip::inet; exception when invalid_text_representation then addr:=null;end;
 if p_kind='time' then
  update public.scc_hub_visits set seconds=least(86400,seconds+p_seconds)
   where id=p_visit and page=p_page and kind='view' and address is not distinct from addr and at_time>now()-interval '168 hours';
 else
  insert into public.scc_hub_visits(id,page,kind,address) values(p_visit,p_page,p_kind,addr) on conflict do nothing;
 end if;
end $$;
create function public.scc_network_report(p_days int,p_ip text,p_label text) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare addr inet; fp bytea; result jsonb;
begin
 if p_days not in (1,7,30) then raise exception 'Invalid period';end if;
 begin addr:=p_ip::inet; exception when invalid_text_representation then addr:=null;end;
 fp:=pg_catalog.sha256(pg_catalog.inet_send(addr));
 if p_label is not null then
  if p_label not in ('SCC','My Home','Clear') or fp is null then raise exception 'Invalid network';end if;
  delete from public.scc_hub_networks where fingerprint=fp or label=p_label;
  if p_label<>'Clear' then insert into public.scc_hub_networks(label,fingerprint) values(p_label,fp);end if;
 end if;
 with recent as (
 select v.at_time,v.page,v.kind,host(v.address) as ip,v.seconds,coalesce(n.label,'Unknown') as network
 from public.scc_hub_visits v left join public.scc_hub_networks n on n.fingerprint=pg_catalog.sha256(pg_catalog.inet_send(v.address)) and n.marked_at>now()-interval '30 days'
 where v.page<>'admin' and v.at_time>now()-interval '168 hours' and (v.at_time at time zone 'America/Denver')::date>=(now() at time zone 'America/Denver')::date-(least(p_days,7)-1)
 ), summary as (
 select network,count(*) filter(where kind='view') as views,sum(seconds) as seconds,count(*) filter(where kind='login') as logins from recent group by network
 )
 select jsonb_build_object('daily',(select coalesce(jsonb_agg(d),'[]') from public.scc_usage_report(p_days) d),
 'current',host(addr),'label',(select label from public.scc_hub_networks where fingerprint=fp and marked_at>now()-interval '30 days'),
 'summary',(select coalesce(jsonb_agg(s),'[]') from summary s),
 'recent',(select coalesce(jsonb_agg(r),'[]') from (select * from recent order by at_time desc limit 200) r)) into result;
 return result;
end $$;
revoke all on function public.scc_record_usage(text,text,int,uuid,text), public.scc_network_report(int,text,text) from public,anon,authenticated;
grant execute on function public.scc_record_usage(text,text,int,uuid,text), public.scc_network_report(int,text,text) to service_role;
select cron.schedule('scc-usage-expire','*/15 * * * *',$job$
 delete from public.scc_hub_visits where at_time<=now()-interval '168 hours';
 delete from public.scc_hub_networks where marked_at<=now()-interval '30 days';
$job$);
