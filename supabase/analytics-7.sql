-- Palavras-chave v2: agrupa termos iguais (maiúsculas e acentos), calcula CTR, mostra a página que aparece,
-- lista oportunidades e registra cada envio do Apps Script (para o painel mostrar quando atualizou ou se deu erro).
-- Pode rodar mais de uma vez. Não apaga nada do que já existe.

create table if not exists public.gsc_termo_pagina (
  termo      text    not null,
  pagina     text    not null,
  cliques    integer not null,
  impressoes integer not null,
  posicao    numeric not null,
  primary key (termo, pagina)
);
create table if not exists public.gsc_execucoes (
  id     bigserial primary key,
  em     timestamptz not null default now(),
  ok     boolean not null,
  inicio date,
  fim    date,
  linhas integer,
  erro   text
);
alter table public.gsc_termo_pagina enable row level security;
alter table public.gsc_execucoes   enable row level security;

create or replace function public.gsc_norm(t text) returns text
language sql immutable as $$
  select translate(lower(btrim(coalesce(t, ''))), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc')
$$;

-- recebe um lote; p_limpar = true no primeiro lote de cada envio (apaga o período e o retrato de páginas)
create or replace function public.gsc_importar2(p_token text, p_inicio date, p_fim date, p_linhas json, p_pares json, p_limpar boolean)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer := 0; m integer := 0;
begin
  if not exists (select 1 from gsc_chave where hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex')) then
    raise exception 'acesso negado' using errcode = '42501';
  end if;
  if p_limpar then
    delete from gsc_palavras_chave where data between p_inicio and p_fim or data < current_date - 480;
    if p_pares is not null then delete from gsc_termo_pagina where true; end if;
  end if;
  if p_linhas is not null then
    insert into gsc_palavras_chave
      select data, left(palavra_chave, 300), cliques, impressoes, ctr, posicao
      from json_to_recordset(p_linhas) as l(data date, palavra_chave text, cliques integer, impressoes integer, ctr numeric, posicao numeric)
    on conflict (data, palavra_chave) do update
      set cliques = excluded.cliques, impressoes = excluded.impressoes, ctr = excluded.ctr, posicao = excluded.posicao;
    get diagnostics n = row_count;
  end if;
  if p_pares is not null then
    insert into gsc_termo_pagina
      select left(termo, 300), left(pagina, 500), cliques, impressoes, posicao
      from json_to_recordset(p_pares) as l(termo text, pagina text, cliques integer, impressoes integer, posicao numeric)
    on conflict (termo, pagina) do update
      set cliques = excluded.cliques, impressoes = excluded.impressoes, posicao = excluded.posicao;
    get diagnostics m = row_count;
  end if;
  return n + m;
end $$;

-- o script avisa quando termina, com sucesso ou erro
create or replace function public.gsc_registrar(p_token text, p_ok boolean, p_inicio date, p_fim date, p_linhas integer, p_erro text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from gsc_chave where hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex')) then
    raise exception 'acesso negado' using errcode = '42501';
  end if;
  insert into gsc_execucoes (ok, inicio, fim, linhas, erro) values (p_ok, p_inicio, p_fim, p_linhas, left(p_erro, 500));
  delete from gsc_execucoes where id < (select max(id) - 200 from gsc_execucoes);
end $$;

create or replace function public.gsc_listar(p_days integer)
returns json language plpgsql security definer set search_path = public as $$
declare fim date; ini date;
begin
  if not public.eh_lojista() then raise exception 'acesso negado' using errcode = '42501'; end if;
  select max(data) into fim from gsc_palavras_chave;
  if fim is null then
    return json_build_object('inicio', null, 'fim', null, 'termos', '[]'::json, 'oportunidades', '[]'::json,
      'status', (select row_to_json(s) from (select em, ok, erro from gsc_execucoes order by id desc limit 1) s));
  end if;
  ini := fim - (least(greatest(coalesce(p_days, 30), 1), 90) - 1);
  return (
    with b as (
      select gsc_norm(palavra_chave) as k, palavra_chave, sum(cliques) as c, sum(impressoes) as i, sum(posicao * impressoes) as pi
      from gsc_palavras_chave where data between ini and fim group by 1, 2
    ), g as (
      select k, (array_agg(palavra_chave order by i desc))[1] as q, sum(c)::int as c, sum(i)::int as i,
             round(sum(pi) / nullif(sum(i), 0), 1) as p,
             round(sum(c)::numeric / nullif(sum(i), 0), 4) as ctr
      from b group by k
    ), x as (
      select g.*, (select pagina from gsc_termo_pagina tp where gsc_norm(tp.termo) = g.k order by tp.cliques desc, tp.impressoes desc limit 1) as pagina
      from g
    )
    select json_build_object(
      'inicio', (select min(data) from gsc_palavras_chave where data between ini and fim),
      'fim', fim,
      'status', (select row_to_json(s) from (select em, ok, erro from gsc_execucoes order by id desc limit 1) s),
      'total_cliques', (select coalesce(sum(c), 0) from g),
      'total_impressoes', (select coalesce(sum(i), 0) from g),
      'total_termos', (select count(*) from g),
      'termos', (select coalesce(json_agg(t), '[]') from (select q, c, i, ctr, p, pagina from x order by c desc, i desc limit 150) t),
      'oportunidades', (select coalesce(json_agg(t), '[]') from (select q, c, i, ctr, p, pagina from x where p between 4 and 20 and i >= 20 order by i desc limit 30) t)
    )
  );
end $$;

revoke all on function public.gsc_importar2(text,date,date,json,json,boolean), public.gsc_registrar(text,boolean,date,date,integer,text),
  public.gsc_listar(integer) from public, anon, authenticated;
grant execute on function public.gsc_importar2(text,date,date,json,json,boolean), public.gsc_registrar(text,boolean,date,date,integer,text) to anon;
grant execute on function public.gsc_listar(integer) to authenticated;
