-- Analytics da Marilândia (rode DEPOIS do instalar.sql das avaliações) | cole tudo no Supabase: SQL Editor > New query > Run
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.pageviews (
  view_id     uuid primary key,
  created_at  timestamptz not null default now(),
  visitor     text not null,          -- hash anônimo, muda todo dia
  path        text not null,
  title       text,
  source      text not null,
  device      text not null,
  duration_ms integer
);
create index if not exists pageviews_data on public.pageviews (created_at);
create index if not exists pageviews_visitante on public.pageviews (visitor, created_at);

create table if not exists public.salts  (day date primary key, salt text not null);

-- Ninguém lê nem grava direto nas tabelas; só pelas funções abaixo
alter table public.pageviews enable row level security;
alter table public.salts     enable row level security;

create or replace function public.track(
  p_view uuid, p_path text, p_title text, p_referrer text, p_utm text, p_ads boolean, p_device text
) returns void language plpgsql security definer set search_path = public, extensions as $$
declare
  h     json := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json;
  ip    text := coalesce(h->>'cf-connecting-ip', split_part(h->>'x-forwarded-for', ',', 1), '');
  ua    text := coalesce(h->>'user-agent', '');
  hoje  date := (now() at time zone 'America/Sao_Paulo')::date;
  s     text;
  v     text;
  ref   text := lower(coalesce(p_referrer, ''));
  utm   text := lower(coalesce(p_utm, ''));
  origem text;
begin
  if ua ~* '(bot|crawl|spider|slurp|headless|lighthouse|preview)' then return; end if;

  insert into salts values (hoje, encode(gen_random_bytes(16), 'hex')) on conflict do nothing;
  delete from salts where day < hoje;   -- sem o sal antigo, o hash não pode ser refeito
  select salt into s from salts where day = hoje;
  v := encode(digest(s || ip || ua, 'sha256'), 'hex');

  -- trava simples contra abuso
  if (select count(*) from pageviews where visitor = v and created_at > now() - interval '1 day') >= 500 then return; end if;

  origem := case
    when p_ads then 'Google Ads'
    when utm ~ '(instagram|facebook|whatsapp|tiktok|linkedin|youtube)' or utm in ('ig','fb')
      or ref ~ '(^|\.)(instagram\.com|facebook\.com|whatsapp\.com|wa\.me|tiktok\.com|linkedin\.com|lnkd\.in|youtube\.com|t\.co|x\.com|twitter\.com|pinterest\.com)$'
      then 'Redes Sociais'
    when utm = 'google' or ref ~ '(^|\.)google\.[a-z.]+$' or ref = 'com.google.android.googlequicksearchbox' then 'Google'
    when ref ~ '(^|\.)(bing\.com|duckduckgo\.com|yahoo\.com)$' then 'Outros buscadores'
    when ref = '' and utm = '' then 'Direto'
    else 'Outros sites'
  end;

  insert into pageviews (view_id, visitor, path, title, source, device)
  values (p_view, v, left(p_path, 300), left(p_title, 200), origem,
          case when p_device = 'Mobile' then 'Mobile' else 'Desktop' end)
  on conflict do nothing;

  delete from pageviews where created_at < now() - interval '13 months';
end $$;

create or replace function public.track_time(p_view uuid, p_ms integer)
returns void language sql security definer set search_path = public as $$
  update pageviews set duration_ms = greatest(coalesce(duration_ms, 0), least(greatest(p_ms, 0), 1800000))
  where view_id = p_view and created_at > now() - interval '1 day';
$$;

create or replace function public.stats(p_days integer)
returns json language plpgsql security definer set search_path = public as $$
declare
  tz    constant text := 'America/Sao_Paulo';
  n     integer := least(greatest(coalesce(p_days, 7), 1), 90);
  hoje  date := (now() at time zone tz)::date;
  ini   timestamptz := ((hoje - (n - 1))::timestamp) at time zone tz;
  r     json;
begin
  if not public.eh_lojista() then
    raise exception 'acesso negado' using errcode = '42501';
  end if;

  with base as (
    select *, case when created_at - lag(created_at) over w <= interval '30 minutes' then 0 else 1 end as nova
    from pageviews where created_at >= ini
    window w as (partition by visitor order by created_at)
  ), s as (
    select *, sum(nova) over (partition by visitor order by created_at) as sessao from base
  ), sessoes as (
    select visitor, sessao, count(*) as paginas,
           (array_agg(source order by created_at))[1] as source,
           (array_agg(device order by created_at))[1] as device
    from s group by visitor, sessao
  )
  select json_build_object(
    'pageviews', (select count(*) from s),
    'visitors',  (select count(distinct visitor) from s),
    'avg_ms',    (select round(avg(duration_ms)) from s),
    'bounce',    (select round(100.0 * count(*) filter (where paginas = 1) / nullif(count(*), 0), 1) from sessoes),
    'daily',     (select json_agg(json_build_object('d', d, 'v', coalesce(c, 0)) order by d)
                  from (select hoje - g as d from generate_series(0, n - 1) g) dias
                  left join (select (created_at at time zone tz)::date as d, count(*) c from s group by 1) t using (d)),
    'pages',     (select coalesce(json_agg(p), '[]') from (
                    select path, max(title) as title, count(*) as v from s group by path order by v desc, path limit 10) p),
    'sources',   (select coalesce(json_agg(x), '[]') from (
                    select source as k, count(*) as v from sessoes group by 1 order by v desc) x),
    'devices',   (select coalesce(json_agg(x), '[]') from (
                    select device as k, count(*) as v from sessoes group by 1 order by v desc) x)
  ) into r;
  return r;
end $$;

revoke execute on function public.track(uuid,text,text,text,text,boolean,text), public.track_time(uuid,integer), public.stats(integer) from public, anon, authenticated;
grant execute on function public.track(uuid,text,text,text,text,boolean,text), public.track_time(uuid,integer) to anon, authenticated;
grant execute on function public.stats(integer) to authenticated;

revoke all on public.pageviews, public.salts from public, anon, authenticated;
