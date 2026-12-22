-- Cliques nos botões flutuantes do celular: WhatsApp, compartilhar e casinha.
-- Só acrescenta uma tabela e duas funções; não mexe no que já existe.
create table if not exists public.botao_cliques (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  botao      text not null check (botao in ('whatsapp','compartilhar','casinha')),
  path       text not null
);
alter table public.botao_cliques enable row level security;

create or replace function public.track_botao(p_botao text, p_path text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_botao not in ('whatsapp','compartilhar','casinha') then return; end if;
  insert into botao_cliques (botao, path) values (p_botao, left(coalesce(p_path, '/'), 300));
end $$;

create or replace function public.botoes(p_days integer)
returns json language plpgsql security definer set search_path = public as $$
declare
  tz constant text := 'America/Sao_Paulo';
  n integer := least(greatest(coalesce(p_days, 30), 1), 90);
  ini timestamptz := (((now() at time zone tz)::date - (n - 1))::timestamp) at time zone tz;
  r json;
begin
  if not public.eh_lojista() then raise exception 'acesso negado' using errcode = '42501'; end if;
  with c as (
    select *, (path like '/produtos/%' and path not in ('/produtos/', '/produtos/index.html')) or path like '%#produto-%' as produto
    from botao_cliques where created_at >= ini
  )
  select json_build_object(
    'totais', (select coalesce(json_agg(t), '[]') from (
        select botao, count(*) as total, count(*) filter (where produto) as produto, count(*) filter (where not produto) as outras
        from c group by botao) t),
    'ultimos', (select coalesce(json_agg(u), '[]') from (
        select to_char(created_at at time zone tz, 'DD/MM HH24:MI') as quando, botao, path
        from c order by created_at desc limit 100) u)
  ) into r;
  return r;
end $$;

revoke all on function public.track_botao(text,text), public.botoes(integer) from public, anon, authenticated;
grant execute on function public.track_botao(text,text) to anon, authenticated;
grant execute on function public.botoes(integer) to authenticated;
