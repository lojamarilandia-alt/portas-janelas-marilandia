-- Fase 4: origem de cada clique no WhatsApp/orçamento
alter table public.events add column if not exists source text;
drop function if exists public.track_event(text,text,text,text);
create or replace function public.origem(p_ref text, p_utm text, p_medium text, p_ads boolean)
returns text language sql immutable set search_path = public as $$
  select case
    when p_ads then 'Google Ads'
    when utm in ('ig','instagram') or utm like '%instagram%' then case when pago then 'Instagram Ads' else 'Instagram' end
    when utm in ('fb','facebook') or utm like '%facebook%' then case when pago then 'Facebook Ads' else 'Facebook' end
    when utm like '%whatsapp%' then 'WhatsApp'
    when utm = 'google' then case when pago then 'Google Ads' else 'Google' end
    when utm ~ '(tiktok|linkedin|youtube|pinterest|twitter)' then 'Outras redes sociais'
    when utm <> '' then 'Outras campanhas'
    when ref ~ '(^|\.)instagram\.com$' then 'Instagram'
    when ref ~ '(^|\.)(facebook\.com|fb\.com|messenger\.com)$' then 'Facebook'
    when ref ~ '(^|\.)(whatsapp\.com|wa\.me)$' then 'WhatsApp'
    when ref ~ '(^|\.)(tiktok\.com|linkedin\.com|lnkd\.in|youtube\.com|t\.co|x\.com|twitter\.com|pinterest\.com)$' then 'Outras redes sociais'
    when ref ~ '(^|\.)google\.[a-z.]+$' or ref = 'com.google.android.googlequicksearchbox' then 'Google'
    when ref ~ '(^|\.)(bing\.com|duckduckgo\.com|yahoo\.com)$' then 'Outros buscadores'
    when ref = '' then 'Direto'
    else 'Outros sites'
  end
  from (select lower(coalesce(p_ref, '')) as ref, lower(coalesce(p_utm, '')) as utm,
               lower(coalesce(p_medium, '')) ~ '(cpc|ppc|paid|ads|anuncio|pago)' as pago) x
$$;
revoke all on function public.origem(text,text,text,boolean) from public, anon, authenticated;

create or replace function public.track(
  p_view uuid, p_path text, p_title text, p_referrer text, p_utm text, p_ads boolean, p_device text,
  p_medium text default '', p_campaign text default ''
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

  origem := public.origem(p_referrer, p_utm, p_medium, p_ads);

  insert into pageviews (view_id, visitor, path, title, source, device, utm_source, utm_medium, utm_campaign)
  values (p_view, v, left(p_path, 300), left(p_title, 200), origem,
          case when p_device = 'Mobile' then 'Mobile' else 'Desktop' end,
          nullif(left(utm, 60), ''), nullif(left(lower(p_medium), 60), ''), nullif(left(lower(p_campaign), 80), ''))
  on conflict do nothing;

  delete from pageviews where created_at < now() - interval '13 months';
end $$;

create or replace function public.track_event(p_kind text, p_path text, p_title text, p_term text default '',
  p_ref text default '', p_utm text default '', p_medium text default '', p_ads boolean default false, p_known boolean default false)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare
  h  json := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json;
  ip text := coalesce(h->>'cf-connecting-ip', split_part(h->>'x-forwarded-for', ',', 1), '');
  ua text := coalesce(h->>'user-agent', '');
  hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v  text;
  termo text;
  orig text;
begin
  if ua ~* '(bot|crawl|spider|slurp|headless|lighthouse|preview)' or p_kind not in ('whatsapp','orcamento','busca') then return; end if;
  insert into salts values (hoje, encode(gen_random_bytes(16), 'hex')) on conflict do nothing;
  select encode(digest(salt || ip || ua, 'sha256'), 'hex') into v from salts where day = hoje;
  if (select count(*) from events where visitor = v and created_at > now() - interval '1 day') >= 100 then return; end if;
  if p_kind = 'busca' then
    -- remove e-mails e sequências longas de números (telefone, CPF) antes de gravar
    termo := regexp_replace(lower(coalesce(p_term, '')), '\S+@\S+', '', 'g');
    termo := regexp_replace(termo, '\d{3}\.\d{3}\.\d{3}-?\d{2}|(\(?\d{2}\)?[ .-]?)?\d{4,5}[ .-]?\d{4}|\d{8,}', '', 'g');
    termo := left(btrim(regexp_replace(termo, '\s+', ' ', 'g')), 80);
    if termo = '' then return; end if;
  end if;
  if p_known then
    orig := public.origem(p_ref, p_utm, p_medium, p_ads);
  else   -- aba nova sem a origem guardada: usa a da primeira página vista nas últimas 2 horas
    select source into orig from pageviews where visitor = v and created_at > now() - interval '2 hours' order by created_at limit 1;
  end if;
  insert into events (visitor, kind, path, title, term, source) values (v, p_kind, left(p_path, 300), left(p_title, 200), termo, orig);
  delete from events where created_at < now() - interval '13 months';
end $$;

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
           (array_agg(utm_source order by created_at))[1] as us,
           (array_agg(utm_medium order by created_at))[1] as um,
           (array_agg(utm_campaign order by created_at))[1] as uc,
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
                 select s.path, max(s.title) as title, count(*) as v,
                        coalesce((select count(*) from events e where e.path = s.path and e.kind = 'whatsapp' and e.created_at >= ini), 0) as w
                 from s group by s.path order by v desc, s.path limit 25) p),
    'zap',    (select coalesce(json_agg(z), '[]') from (
                 select path, max(title) as title, coalesce(source, 'Não registrada') as source,
                        count(*) filter (where kind = 'whatsapp') as w, count(*) filter (where kind = 'orcamento') as o
                 from events where kind <> 'busca' and created_at >= ini
                 group by path, coalesce(source, 'Não registrada') order by count(*) desc, path limit 30) z),
    'zap_origem', (select coalesce(json_agg(q), '[]') from (
                 select coalesce(source, 'Não registrada') as k, count(*) as v from events
                 where kind <> 'busca' and created_at >= ini group by 1 order by v desc) q),
    'ultimos', (select coalesce(json_agg(u), '[]') from (
                 select to_char(created_at at time zone tz, 'DD/MM HH24:MI') as quando, path, title, kind,
                        coalesce(source, 'Não registrada') as source
                 from events where kind <> 'busca' and created_at >= ini order by created_at desc limit 30) u),
    'searches',(select coalesce(json_agg(b), '[]') from (
                 select term as k, count(*) as v from events where kind = 'busca' and created_at >= ini
                 group by term order by v desc, term limit 15) b),
    'campaigns',(select coalesce(json_agg(c), '[]') from (
                 select us as source, um as medium, uc as campaign, count(*) as v from sessoes where us is not null
                 group by 1, 2, 3 order by v desc limit 15) c),
    'sources',(select coalesce(json_agg(x), '[]') from (select source as k, count(*) as v from sessoes group by 1 order by v desc) x),
    'devices',(select coalesce(json_agg(x), '[]') from (select device as k, count(*) as v from sessoes group by 1 order by v desc) x)
  ) into r;
  return r::json;
end $$;

revoke execute on function public.track_event(text,text,text,text,text,text,text,boolean,boolean), public.stats(integer) from public, anon, authenticated;
grant execute on function public.track_event(text,text,text,text,text,text,text,boolean,boolean) to anon, authenticated;
grant execute on function public.stats(integer) to authenticated;
