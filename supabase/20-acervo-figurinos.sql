-- =========================================================
-- App Rotina NAC · Acervo de figurinos (#/figurinos)
-- Atalho na página inicial leva a uma página que pede um código de acesso.
-- O administrador define o código, cria pastas (quadrados com nome) e envia
-- as fotos de cada pasta pelo painel (aba "Figurinos").
-- Visitantes não leem nenhuma tabela: a única porta é a função
-- acervo_figurinos(codigo), que só responde ao código certo. Muitos códigos
-- errados seguidos do mesmo endereço bloqueiam novas tentativas por 15 minutos.
-- As fotos ficam no bucket "figurinos" com nomes aleatórios (não dá para listar
-- a pasta sem ser administrador).
-- Aplicado automaticamente pelo GitHub (.github/workflows/supabase.yml).
-- =========================================================

-- Código de acesso (uma linha só, id = 1)
create table if not exists public.acervo_config (
  id int primary key default 1 check (id = 1),
  codigo text,
  atualizado_em timestamptz not null default now()
);
alter table public.acervo_config enable row level security;
drop policy if exists "admin gerencia acervo_config" on public.acervo_config;
create policy "admin gerencia acervo_config" on public.acervo_config
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
grant select, insert, update, delete on public.acervo_config to authenticated;

-- Pastas (quadrados) do acervo
create table if not exists public.acervo_pastas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  ordem int,
  criado_em timestamptz not null default now()
);
alter table public.acervo_pastas enable row level security;
drop policy if exists "admin gerencia acervo_pastas" on public.acervo_pastas;
create policy "admin gerencia acervo_pastas" on public.acervo_pastas
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
grant select, insert, update, delete on public.acervo_pastas to authenticated;

-- Fotos de cada pasta
create table if not exists public.acervo_fotos (
  id uuid primary key default gen_random_uuid(),
  pasta_id uuid not null references public.acervo_pastas (id) on delete cascade,
  url text not null,
  caminho text not null,
  legenda text,
  criado_em timestamptz not null default now()
);
create index if not exists acervo_fotos_pasta_idx on public.acervo_fotos (pasta_id, criado_em);
alter table public.acervo_fotos enable row level security;
drop policy if exists "admin gerencia acervo_fotos" on public.acervo_fotos;
create policy "admin gerencia acervo_fotos" on public.acervo_fotos
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
grant select, insert, update, delete on public.acervo_fotos to authenticated;

-- Tentativas erradas de código (fora da API pública)
create schema if not exists nac_controle;
create table if not exists nac_controle.acervo_tentativas (
  origem text not null,
  em timestamptz not null default now()
);
create index if not exists acervo_tentativas_idx on nac_controle.acervo_tentativas (origem, em);

-- Única porta para visitantes: devolve pastas e fotos se o código estiver certo,
-- null se estiver errado, e erro se o acesso ainda não foi configurado.
create or replace function public.acervo_figurinos(p_codigo text)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_codigo text := upper(trim(coalesce(p_codigo, '')));
  v_certo text;
  v_origem text;
begin
  begin
    v_origem := split_part(coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''), ',', 1);
  exception when others then v_origem := '';
  end;
  v_origem := coalesce(nullif(trim(v_origem), ''), 'desconhecida');

  delete from nac_controle.acervo_tentativas where em < now() - interval '1 day';
  if (select count(*) from nac_controle.acervo_tentativas
      where origem = v_origem and em > now() - interval '15 minutes') >= 10 then
    raise exception 'Muitas tentativas com código errado. Aguarde 15 minutos e tente de novo.';
  end if;

  select upper(trim(codigo)) into v_certo from public.acervo_config where id = 1;
  if coalesce(v_certo, '') = '' then
    raise exception 'O acesso ao acervo ainda não foi configurado pela coordenação.';
  end if;

  if v_codigo = '' or v_codigo <> v_certo then
    insert into nac_controle.acervo_tentativas (origem) values (v_origem);
    perform pg_sleep(0.4);
    return null;
  end if;

  return jsonb_build_object('pastas', coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.id, 'nome', p.nome,
      'fotos', coalesce((
        select jsonb_agg(jsonb_build_object('id', f.id, 'url', f.url, 'legenda', f.legenda) order by f.criado_em)
        from public.acervo_fotos f where f.pasta_id = p.id), '[]'::jsonb)
    ) order by p.ordem nulls last, p.nome)
    from public.acervo_pastas p), '[]'::jsonb));
end $$;

revoke execute on function public.acervo_figurinos(text) from public;
grant execute on function public.acervo_figurinos(text) to anon, authenticated;

-- Bucket das fotos (até 5 MB, só imagens). Endereço público, mas com nome aleatório;
-- só o administrador lista, envia e apaga.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('figurinos', 'figurinos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "admin envia fotos de figurinos" on storage.objects;
create policy "admin envia fotos de figurinos" on storage.objects
  for insert to authenticated with check (bucket_id = 'figurinos' and (select public.is_admin()));

drop policy if exists "admin altera fotos de figurinos" on storage.objects;
create policy "admin altera fotos de figurinos" on storage.objects
  for update to authenticated using (bucket_id = 'figurinos' and (select public.is_admin()));

drop policy if exists "admin apaga fotos de figurinos" on storage.objects;
create policy "admin apaga fotos de figurinos" on storage.objects
  for delete to authenticated using (bucket_id = 'figurinos' and (select public.is_admin()));

drop policy if exists "admin vê fotos de figurinos" on storage.objects;
create policy "admin vê fotos de figurinos" on storage.objects
  for select to authenticated using (bucket_id = 'figurinos' and (select public.is_admin()));
