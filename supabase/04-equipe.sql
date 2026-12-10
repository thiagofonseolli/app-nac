-- =========================================================
-- App Rotina NAC · seção "Nossa Equipe" da página inicial
-- Membros da equipe com nome, função, área e uma breve apresentação.
-- Visitantes veem só esses dados (sem telefone/e-mail); o admin gerencia.
-- Aplicado automaticamente pelo GitHub (.github/workflows/supabase.yml).
-- =========================================================

create table if not exists public.equipe (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  funcao text,
  area text check (area in ('esporte', 'arte_cultura')),
  descricao text,
  ordem integer not null default 0,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
alter table public.equipe enable row level security;

drop policy if exists "admin gerencia equipe" on public.equipe;
create policy "admin gerencia equipe" on public.equipe
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "visitantes veem equipe ativa" on public.equipe;
create policy "visitantes veem equipe ativa" on public.equipe
  for select to anon using (ativo);

grant select, insert, update, delete on public.equipe to authenticated;
grant select (id, nome, funcao, area, descricao, ordem) on public.equipe to anon;
