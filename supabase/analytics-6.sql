-- Palavras-chave do Google, enviadas pelo Apps Script (pasta apps-script)
create table if not exists public.gsc_palavras_chave (
  data          date    not null,
  palavra_chave text    not null,
  cliques       integer not null,
  impressoes    integer not null,
  ctr           numeric not null,
  posicao       numeric not null,
  primary key (data, palavra_chave)
);
-- guarda só o hash da senha do script
create table if not exists public.gsc_chave (hash text primary key);
alter table public.gsc_palavras_chave enable row level security;
alter table public.gsc_chave enable row level security;

create or replace function public.gsc_importar(p_token text, p_inicio date, p_fim date, p_linhas json)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not exists (select 1 from gsc_chave where hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex')) then
    raise exception 'acesso negado' using errcode = '42501';
  end if;
  delete from gsc_palavras_chave where data between p_inicio and p_fim or data < current_date - 480;
  insert into gsc_palavras_chave
    select data, left(palavra_chave, 300), cliques, impressoes, ctr, posicao
    from json_to_recordset(p_linhas) as l(data date, palavra_chave text, cliques integer, impressoes integer, ctr numeric, posicao numeric)
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function public.gsc_listar(p_days integer)
returns json language plpgsql security definer set search_path = public as $$
declare corte date := current_date - (least(greatest(coalesce(p_days, 30), 1), 90) + 3);  -- o Google atrasa uns 3 dias
begin
  if not public.eh_lojista() then raise exception 'acesso negado' using errcode = '42501'; end if;
  return (select json_build_object('inicio', min(data), 'fim', max(data), 'termos', (
      select coalesce(json_agg(t), '[]') from (
        select palavra_chave as q, sum(cliques) as c, sum(impressoes) as i,
               round(sum(posicao * impressoes) / nullif(sum(impressoes), 0), 1) as p
        from gsc_palavras_chave where data > corte group by 1 order by 2 desc, 3 desc limit 100) t))
    from gsc_palavras_chave where data > corte);
end $$;

revoke all on function public.gsc_importar(text,date,date,json), public.gsc_listar(integer) from public, anon, authenticated;
grant execute on function public.gsc_importar(text,date,date,json) to anon;
grant execute on function public.gsc_listar(integer) to authenticated;
