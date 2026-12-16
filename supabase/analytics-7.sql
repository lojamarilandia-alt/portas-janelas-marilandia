-- Redes sociais: origem separada por rede, cliques nos links sociais e números por rede
create or replace function public.origem(p_ref text, p_utm text, p_medium text, p_ads boolean)
returns text language sql immutable set search_path = public as $$
  select case
    when p_ads then 'Google Ads'
    when utm = 'ig' or utm like '%instagram%' then case when pago then 'Instagram Ads' else 'Instagram' end
    when utm = 'fb' or utm like '%facebook%' then case when pago then 'Facebook Ads' else 'Facebook' end
    when utm = 'tt' or utm like '%tiktok%' then 'TikTok'
    when utm = 'yt' or utm like '%youtube%' then 'YouTube'
    when utm like '%pinterest%' then 'Pinterest'
    when utm like '%whatsapp%' then 'WhatsApp'
    when utm = 'google' then case when pago then 'Google Ads' else 'Google' end
    when utm ~ '(linkedin|twitter)' then 'Outras redes sociais'
    when utm <> '' then 'Outras campanhas'
    when ref ~ '(^|\.)instagram\.com$' or ref = 'com.instagram.android' then 'Instagram'
    when ref ~ '(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$' or ref like 'com.facebook.%' then 'Facebook'
    when ref ~ '(^|\.)tiktok\.com$' or ref = 'com.zhiliaoapp.musically' then 'TikTok'
    when ref ~ '(^|\.)(youtube\.com|youtu\.be)$' or ref = 'com.google.android.youtube' then 'YouTube'
    when ref ~ '(^|\.)(pinterest\.[a-z.]+|pin\.it)$' then 'Pinterest'
    when ref ~ '(^|\.)(whatsapp\.com|wa\.me)$' or ref like 'com.whatsapp%' then 'WhatsApp'
    when ref ~ '(^|\.)(linkedin\.com|lnkd\.in|t\.co|x\.com|twitter\.com)$' then 'Outras redes sociais'
    when ref ~ '(^|\.)google\.[a-z.]+$' or ref = 'com.google.android.googlequicksearchbox' then 'Google'
    when ref ~ '(^|\.)(bing\.com|duckduckgo\.com|yahoo\.com)$' then 'Outros buscadores'
    when ref = '' then 'Direto'
    else 'Outros sites'
  end
  from (select lower(coalesce(p_ref, '')) as ref, lower(coalesce(p_utm, '')) as utm,
               lower(coalesce(p_medium, '')) ~ '(cpc|ppc|paid|ads|anuncio|pago)' as pago) x
$$;
revoke all on function public.origem(text,text,text,boolean) from public, anon, authenticated;

create table if not exists public.social_clicks (
  created_at timestamptz not null default now(),
  rede text not null,
  path text not null
);
alter table public.social_clicks enable row level security;
revoke all on public.social_clicks from public, anon, authenticated;

create or replace function public.track_social(p_rede text, p_path text)
returns void language plpgsql security definer set search_path = public as $$
declare ua text := coalesce((nullif(current_setting('request.headers', true), '')::json)->>'user-agent', '');
begin
  if ua ~* '(bot|crawl|spider|slurp|headless|lighthouse|preview)'
     or p_rede not in ('Instagram','Facebook','YouTube','TikTok','Pinterest') then return; end if;
  if (select count(*) from social_clicks where created_at > now() - interval '1 hour') >= 300 then return; end if;
  insert into social_clicks (rede, path) values (p_rede, left(p_path, 300));
  delete from social_clicks where created_at < now() - interval '13 months';
end $$;

create or replace function public.redes(p_days integer)
returns json language plpgsql security definer set search_path = public as $$
declare
  tz constant text := 'America/Sao_Paulo';
  n integer := least(greatest(coalesce(p_days, 30), 1), 90);
  hoje date := (now() at time zone tz)::date;
  ini timestamptz := ((hoje - (n - 1))::timestamp) at time zone tz;
  r json;
begin
  if not public.eh_lojista() then raise exception 'acesso negado' using errcode = '42501'; end if;
  with vindos as (   -- o visitante muda de código a cada dia: um por pessoa por dia
    select distinct on (visitor) visitor, replace(source, ' Ads', '') as rede, utm_campaign as campanha,
           (created_at at time zone tz)::date as d
    from pageviews where created_at >= ini
      and replace(source, ' Ads', '') in ('Instagram','Facebook','YouTube','TikTok','Pinterest','WhatsApp')
    order by visitor, created_at
  ), chamou as (
    select distinct visitor from events where kind in ('whatsapp','orcamento') and created_at >= ini
  ), v as (
    select vindos.*, (c.visitor is not null)::int as pediu from vindos left join chamou c using (visitor)
  )
  select json_build_object(
    'redes', (select coalesce(json_agg(x), '[]') from (
        select rede, count(*) as visitas, sum(pediu) as pedidos from v group by rede) x),
    'paginas', (select coalesce(json_agg(x), '[]') from (
        select rede, path, v from (
          select v.rede, p.path, count(*) as v, row_number() over (partition by v.rede order by count(*) desc, p.path) as pos
          from v join pageviews p using (visitor) group by 1, 2) t where pos <= 3 order by rede, pos) x),
    'dias', (select json_agg(g::date order by g) from generate_series(hoje - (n - 1), hoje, interval '1 day') g),
    'diario', (select coalesce(json_agg(x), '[]') from (select rede, d, count(*) as v from v group by 1, 2) x),
    'campanhas', (select coalesce(json_agg(x), '[]') from (
        select rede, campanha, count(*) as visitas, sum(pediu) as pedidos from v
        where campanha is not null group by 1, 2 order by 3 desc limit 20) x),
    'cliques', (select coalesce(json_agg(x), '[]') from (
        select rede, count(*) as v from social_clicks where created_at >= ini group by 1) x)
  ) into r;
  return r;
end $$;

revoke all on function public.track_social(text,text), public.redes(integer) from public, anon, authenticated;
grant execute on function public.track_social(text,text) to anon, authenticated;
grant execute on function public.redes(integer) to authenticated;
