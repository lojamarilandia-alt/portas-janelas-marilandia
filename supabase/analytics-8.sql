-- Funil de vendas, rolagem da página e cidade aproximada
alter table public.pageviews add column if not exists scrolled boolean;
alter table public.pageviews add column if not exists city text;

create or replace function public.track_funil(p_view uuid, p_scrolled boolean default false, p_city text default '')
returns void language sql security definer set search_path = public as $$
  update pageviews set scrolled = coalesce(scrolled, false) or coalesce(p_scrolled, false),
                       city = coalesce(city, nullif(left(p_city, 40), ''))
  where view_id = p_view and created_at > now() - interval '1 day';
$$;

create or replace function public.funil(p_days integer)
returns json language plpgsql security definer set search_path = public as $$
declare
  tz constant text := 'America/Sao_Paulo';
  n integer := least(greatest(coalesce(p_days, 30), 1), 90);
  ini timestamptz := (((now() at time zone tz)::date - (n - 1))::timestamp) at time zone tz;
  r json;
begin
  if not public.eh_lojista() then raise exception 'acesso negado' using errcode = '42501'; end if;
  with v as (   -- uma linha por pessoa por dia
    select visitor,
           bool_or(path like '/produtos/%' and path not in ('/produtos/', '/produtos/index.html')) as produto,
           bool_or(path like '/produtos/%' and path not in ('/produtos/', '/produtos/index.html') and coalesce(scrolled, false)) as rolou
    from pageviews where created_at >= ini group by visitor
  ), z as (
    select distinct visitor from events where kind = 'whatsapp' and created_at >= ini
  )
  select json_build_object(
    'visitantes', count(*),
    'produto', count(*) filter (where produto),
    'rolou', count(*) filter (where rolou),
    'zap', count(*) filter (where rolou and z.visitor is not null),
    'zap_total', count(z.visitor),
    'rolagem_desde', (select (min(created_at) at time zone tz)::date from pageviews where scrolled is not null),
    'cliques', (select coalesce(json_agg(c), '[]') from (
        select to_char(e.created_at at time zone tz, 'DD/MM/YYYY') as data, to_char(e.created_at at time zone tz, 'HH24:MI') as hora,
               (select p.city from pageviews p where p.visitor = e.visitor and p.city is not null order by p.created_at desc limit 1) as cidade,
               e.title, e.path, coalesce(e.source, 'Não registrada') as source
        from events e where e.kind = 'whatsapp' and e.created_at >= ini order by e.created_at desc limit 500) c)
  ) into r
  from v left join z using (visitor);
  return r;
end $$;

revoke all on function public.track_funil(uuid,boolean,text), public.funil(integer) from public, anon, authenticated;
grant execute on function public.track_funil(uuid,boolean,text) to anon, authenticated;
grant execute on function public.funil(integer) to authenticated;
