-- Portas e Janelas Marilândia: avaliações, perguntas e comentários com moderação.
-- Cole tudo no SQL Editor do Supabase e clique em "Run". Pode rodar de novo sem perder dados.

create table if not exists public.envios (
  id            uuid primary key default gen_random_uuid(),
  tipo          text not null check (tipo in ('avaliacao', 'pergunta')),
  pagina        text not null check (pagina ~ '^(produto:p[0-9]{3,4}|blog:[a-z0-9-]{1,120})$'),
  titulo        text not null check (char_length(titulo) between 1 and 200),
  nome          text not null check (char_length(btrim(nome)) between 2 and 60),
  nota          smallint,
  texto         text not null check (char_length(btrim(texto)) between 5 and 1000 and char_length(texto) <= 1000),
  status        text not null default 'pendente' check (status in ('pendente', 'aprovado', 'excluido')),
  resposta      text check (resposta is null or char_length(resposta) between 1 and 2000),
  criado_em     timestamptz not null default now(),
  respondido_em timestamptz,
  constraint nota_conforme_tipo check (
    (tipo = 'avaliacao' and nota is not null and nota between 1 and 5 and pagina like 'produto:%')
    or (tipo = 'pergunta' and nota is null)
  )
);
create index if not exists envios_pagina_idx on public.envios (pagina, status, criado_em desc);
create index if not exists envios_status_idx on public.envios (status, criado_em desc);

-- Quem pode moderar (só é preenchida por você, no SQL Editor).
create table if not exists public.lojistas (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create or replace function public.eh_lojista()
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.lojistas l where l.user_id = auth.uid()) $$;

-- Freio contra enxurrada de spam, aplicado dentro do banco.
create or replace function public.envios_antispam()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('public.envios_antispam'));
  new.criado_em := now();
  if (select count(*) from public.envios e where e.criado_em > now() - interval '1 minute') >= 15 then
    raise exception 'muitos_envios' using errcode = 'P0001';
  end if;
  if (select count(*) from public.envios e where e.status = 'pendente') >= 500 then
    raise exception 'fila_cheia' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.envios e
             where e.pagina = new.pagina and e.tipo = new.tipo and e.texto = new.texto
               and e.criado_em > now() - interval '1 day') then
    raise exception 'envio_repetido' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists envios_antispam on public.envios;
create trigger envios_antispam before insert on public.envios
  for each row execute function public.envios_antispam();

-- Data da resposta é sempre definida pelo banco.
create or replace function public.envios_resposta()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.resposta is distinct from old.resposta then
    new.respondido_em := case when new.resposta is null then null else now() end;
  end if;
  return new;
end $$;
drop trigger if exists envios_resposta on public.envios;
create trigger envios_resposta before update on public.envios
  for each row execute function public.envios_resposta();

-- Permissões por coluna: o visitante não consegue escolher status, resposta nem data,
-- e a loja não consegue alterar o texto, o nome ou a nota escritos pelo cliente.
alter table public.envios enable row level security;
alter table public.lojistas enable row level security;
revoke all on public.envios, public.lojistas from public, anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select on public.envios to anon, authenticated;
grant insert (tipo, pagina, titulo, nome, nota, texto) on public.envios to anon, authenticated;
grant update (status, resposta) on public.envios to authenticated;
grant delete on public.envios to authenticated;
grant select on public.lojistas to authenticated;
revoke all on function public.eh_lojista() from public;
grant execute on function public.eh_lojista() to anon, authenticated;
revoke all on function public.envios_antispam() from public, anon, authenticated;
revoke all on function public.envios_resposta() from public, anon, authenticated;

drop policy if exists "publico le aprovados" on public.envios;
create policy "publico le aprovados" on public.envios for select to anon, authenticated
  using (status = 'aprovado');
drop policy if exists "publico envia pendente" on public.envios;
create policy "publico envia pendente" on public.envios for insert to anon, authenticated
  with check (status = 'pendente' and resposta is null and respondido_em is null);
drop policy if exists "lojista le tudo" on public.envios;
create policy "lojista le tudo" on public.envios for select to authenticated
  using ((select public.eh_lojista()));
drop policy if exists "lojista modera" on public.envios;
create policy "lojista modera" on public.envios for update to authenticated
  using ((select public.eh_lojista())) with check ((select public.eh_lojista()));
drop policy if exists "lojista apaga" on public.envios;
create policy "lojista apaga" on public.envios for delete to authenticated
  using ((select public.eh_lojista()));
drop policy if exists "lojista se reconhece" on public.lojistas;
create policy "lojista se reconhece" on public.lojistas for select to authenticated
  using (user_id = auth.uid());
