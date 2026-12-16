-- Fase 2: online agora, cliques no WhatsApp/orçamento, período anterior e horários de pico
alter table public.pageviews add column if not exists last_seen timestamptz;
create index if not exists pageviews_online on public.pageviews (last_seen);
create table if not exists public.events (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  visitor    text not null,
  kind       text not null check (kind in ('whatsapp','orcamento')),
  path       text not null,
  title      text
);
create index if not exists events_data on public.events (created_at);
alter table public.events enable row level security;
revoke all on public.events from public, anon, authenticated;

create or replace function public.track_event(p_kind text, p_path text, p_title text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare
  h  json := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json;
  ip text := coalesce(h->>'cf-connecting-ip', split_part(h->>'x-forwarded-for', ',', 1), '');
  ua text := coalesce(h->>'user-agent', '');
  hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v  text;
begin
  if ua ~* '(bot|crawl|spider|slurp|headless|lighthouse|preview)' or p_kind not in ('whatsapp','orcamento') then return; end if;
  insert into salts values (hoje, encode(gen_random_bytes(16), 'hex')) on conflict do nothing;
  select encode(digest(salt || ip || ua, 'sha256'), 'hex') into v from salts where day = hoje;
  if (select count(*) from events where visitor = v and created_at > now() - interval '1 day') >= 100 then return; end if;
  insert into events (visitor, kind, path, title) values (v, p_kind, left(p_path, 300), left(p_title, 200));
  delete from events where created_at < now() - interval '13 months';
end $$;

create or replace function public.track_time(p_view uuid, p_ms integer)
returns void language sql security definer set search_path = public as $$
  update pageviews set duration_ms = greatest(coalesce(duration_ms, 0), least(greatest(p_ms, 0), 1800000)), last_seen = now()
  where view_id = p_view and created_at > now() - interval '1 day';
$$;

create or replace function public.resumo(p_ini timestamptz, p_fim timestamptz)
returns json language sql stable set search_path = public as $$
  with base as (
    select *, case when created_at - lag(created_at) over w <= interval '30 minutes' then 0 else 1 end as nova
    from pageviews where created_at >= p_ini and created_at < p_fim
    window w as (partition by visitor order by created_at)
  ), s as (
    select *, sum(nova) over (partition by visitor order by created_at) as sessao from base
  ), sessoes as (
    select count(*) as paginas from s group by visitor, sessao
  )
  select json_build_object(
    'pageviews', (select count(*) from s),
    'visitors',  (select count(distinct visitor) from s),
    'avg_ms',    (select round(avg(duration_ms)) from s),
    'bounce',    (select round(100.0 * count(*) filter (where paginas = 1) / nullif(count(*), 0), 1) from sessoes),
    'clicks',    (select count(*) from events where created_at >= p_ini and created_at < p_fim))
$$;
revoke all on function public.resumo(timestamptz, timestamptz) from public, anon, authenticated;

create or replace function public.stats(p_days integer)
returns json language plpgsql security definer set search_path = public as $$
declare
  tz   constant text := 'America/Sao_Paulo';
  n    integer := least(greatest(coalesce(p_days, 7), 1), 90);
  hoje date := (now() at time zone tz)::date;
  ini  timestamptz := ((hoje - (n - 1))::timestamp) at time zone tz;
  ant  timestamptz := ini - make_interval(days => n);
  r    jsonb;
begin
  if not public.eh_lojista() then
    raise exception 'acesso negado' using errcode = '42501';
  end if;
  r := public.resumo(ini, now() + interval '1 second')::jsonb;
  -- só compara se a coleta já existia no início do período anterior
  r := r || jsonb_build_object('prev', case when (select min(created_at) from pageviews) <= ant
         then public.resumo(ant, now() - make_interval(days => n)) end);

  with base as (
    select *, case when created_at - lag(created_at) over w <= interval '30 minutes' then 0 else 1 end as nova
    from pageviews where created_at >= ini
    window w as (partition by visitor order by created_at)
  ), s as (
    select *, sum(nova) over (partition by visitor order by created_at) as sessao from base
  ), sessoes as (
    select (array_agg(source order by created_at))[1] as source,
           (array_agg(device order by created_at))[1] as device
    from s group by visitor, sessao
  )
  select r || jsonb_build_object(
    'online', (select count(distinct visitor) from pageviews where coalesce(last_seen, created_at) > now() - interval '5 minutes'),
    'daily',  (select json_agg(json_build_object('d', d, 'v', coalesce(c, 0)) order by d)
               from (select hoje - g as d from generate_series(0, n - 1) g) dias
               left join (select (created_at at time zone tz)::date as d, count(*) c from s group by 1) t using (d)),
    'hours',  (select json_agg(coalesce(c, 0) order by hr)
               from generate_series(0, 23) hr
               left join (select extract(hour from created_at at time zone tz)::int as hr, count(*) c from s group by 1) t using (hr)),
    'pages',  (select coalesce(json_agg(p), '[]') from (
                 select path, max(title) as title, count(*) as v from s group by path order by v desc, path limit 10) p),
    'zap',    (select coalesce(json_agg(z), '[]') from (
                 select path, max(title) as title, count(*) filter (where kind = 'whatsapp') as w,
                        count(*) filter (where kind = 'orcamento') as o
                 from events where created_at >= ini group by path order by count(*) desc, path limit 15) z),
    'sources',(select coalesce(json_agg(x), '[]') from (select source as k, count(*) as v from sessoes group by 1 order by v desc) x),
    'devices',(select coalesce(json_agg(x), '[]') from (select device as k, count(*) as v from sessoes group by 1 order by v desc) x)
  ) into r;
  return r::json;
end $$;

revoke execute on function public.track_event(text,text,text), public.track_time(uuid,integer), public.stats(integer) from public, anon, authenticated;
grant execute on function public.track_event(text,text,text), public.track_time(uuid,integer) to anon, authenticated;
grant execute on function public.stats(integer) to authenticated;
