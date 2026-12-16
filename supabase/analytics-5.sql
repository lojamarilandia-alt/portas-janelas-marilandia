-- Fase 5: páginas de entrada vindas do Google (orgânico e anúncios)
create or replace function public.google_paginas(p_days integer)
returns json language plpgsql security definer set search_path = public as $$
declare
  tz  constant text := 'America/Sao_Paulo';
  n   integer := least(greatest(coalesce(p_days, 7), 1), 90);
  ini timestamptz := (((now() at time zone tz)::date - (n - 1))::timestamp) at time zone tz;
begin
  if not public.eh_lojista() then
    raise exception 'acesso negado' using errcode = '42501';
  end if;
  return (select coalesce(json_agg(p), '[]') from (
    select path, max(title) as title,
           count(*) filter (where source = 'Google') as organico,
           count(*) filter (where source = 'Google Ads') as anuncios
    from pageviews where created_at >= ini and source in ('Google', 'Google Ads')
    group by path order by count(*) desc, path limit 30) p);
end $$;
revoke execute on function public.google_paginas(integer) from public, anon, authenticated;
grant execute on function public.google_paginas(integer) to authenticated;

-- navegador, país e termo do anúncio (utm_term)
alter table public.pageviews add column if not exists browser text;
alter table public.pageviews add column if not exists country text;
alter table public.pageviews add column if not exists term text;

-- preenchidos no banco, a partir do cabeçalho do pedido (nada muda no rastreador)
create or replace function public.pageview_detalhes() returns trigger language plpgsql as $$
declare
  h  json := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json;
  ua text := coalesce(h->>'user-agent', '');
  p  text := upper(coalesce(h->>'cf-ipcountry', ''));
begin
  new.browser := case
    when ua = '' then null
    when ua ~* 'instagram' then 'Navegador do Instagram'
    when ua ~* 'FBAN|FBAV' then 'Navegador do Facebook'
    when ua ~* 'SamsungBrowser' then 'Samsung Internet'
    when ua ~* 'Edg(e|A|iOS)?/' then 'Edge'
    when ua ~* 'OPR/|Opera' then 'Opera'
    when ua ~* 'Firefox|FxiOS' then 'Firefox'
    when ua ~* 'Chrome|CriOS' then 'Chrome'
    when ua ~* 'Safari' then 'Safari'
    else 'Outros' end;
  new.country := case when p ~ '^[A-Z]{2}$' and p <> 'XX' then p end;
  return new;
end $$;
drop trigger if exists pageview_detalhes on public.pageviews;
create trigger pageview_detalhes before insert on public.pageviews for each row execute function public.pageview_detalhes();

create or replace function public.track_term(p_view uuid, p_term text)
returns void language sql security definer set search_path = public as $$
  update pageviews
     set term = nullif(left(regexp_replace(lower(trim(p_term)), '\S+@\S+|\d{8,}', '', 'g'), 100), '')
   where view_id = p_view and term is null and created_at > now() - interval '10 minutes';
$$;

create or replace function public.tempo_real()
returns json language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_lojista() then raise exception 'acesso negado' using errcode = '42501'; end if;
  return (
    with recentes as (
      select * from pageviews where coalesce(last_seen, created_at) > now() - interval '30 minutes'
    ), agora as (   -- uma linha por visitante online: a página mais recente
      select distinct on (visitor) visitor, path, title, device from recentes
      where coalesce(last_seen, created_at) > now() - interval '5 minutes'
      order by visitor, coalesce(last_seen, created_at) desc, created_at desc
    ), origem as (  -- navegação interna é gravada como Direto, então vale a primeira origem de fora
      select a.visitor, coalesce((select r.source from recentes r where r.visitor = a.visitor and r.source <> 'Direto'
                                  order by r.created_at limit 1), 'Direto') as source
      from agora a
    )
    select json_build_object(
      'online', (select count(*) from agora),
      'paginas', (select coalesce(json_agg(p), '[]') from (
        select path, max(title) as title, count(*) as n from agora group by path order by n desc, path limit 30) p),
      'minutos', (select json_agg(coalesce(c, 0) order by m desc) from generate_series(0, 29) m left join (
        select floor(extract(epoch from now() - created_at) / 60)::int as m, count(*) as c
        from pageviews where created_at > now() - interval '30 minutes' group by 1) t using (m)),
      'origens', (select coalesce(json_agg(x), '[]') from (select source as k, count(*) as v from origem group by 1 order by v desc) x),
      'aparelhos', (select coalesce(json_agg(x), '[]') from (select device as k, count(*) as v from agora group by 1 order by v desc) x),
      'feed', (select coalesce(json_agg(f), '[]') from (
        select greatest(0, extract(epoch from now() - created_at))::int as seg, kind, path, term from (
          (select created_at, 'visita' as kind, path, null::text as term from pageviews
            where created_at > now() - interval '30 minutes' order by created_at desc limit 10)
          union all
          (select created_at, kind, path, term from events
            where created_at > now() - interval '30 minutes' order by created_at desc limit 10)
        ) u order by created_at desc limit 10) f)));
end $$;

create or replace function public.detalhes(p_days integer)
returns json language plpgsql security definer set search_path = public as $$
declare
  tz  constant text := 'America/Sao_Paulo';
  n   integer := least(greatest(coalesce(p_days, 7), 1), 90);
  ini timestamptz := (((now() at time zone tz)::date - (n - 1))::timestamp) at time zone tz;
begin
  if not public.eh_lojista() then raise exception 'acesso negado' using errcode = '42501'; end if;
  return json_build_object(
    'navegadores', (select coalesce(json_agg(x), '[]') from (select browser as k, count(*) as v from pageviews
      where created_at >= ini and browser is not null group by 1 order by v desc limit 10) x),
    'paises', (select coalesce(json_agg(x), '[]') from (select country as k, count(*) as v from pageviews
      where created_at >= ini and country is not null group by 1 order by v desc limit 10) x),
    'termos', (select coalesce(json_agg(x), '[]') from (select term as k, count(*) as v from pageviews
      where created_at >= ini and term is not null group by 1 order by v desc limit 15) x));
end $$;

revoke execute on function public.track_term(uuid,text), public.tempo_real(), public.detalhes(integer) from public, anon, authenticated;
grant execute on function public.track_term(uuid,text) to anon, authenticated;
grant execute on function public.tempo_real(), public.detalhes(integer) to authenticated;
