-- =========================================================
-- App Rotina NAC · tabelas do painel de administração
-- Aplicado automaticamente pelo GitHub (.github/workflows/supabase.yml).
-- Pode rodar de novo sem problema.
-- Antes, crie o usuário admin em Authentication → Users → Add user
-- (e-mail admin@nac.app, a senha fixa do painel, "Auto Confirm User" marcado).
-- =========================================================

-- Quem é administrador (só quem está nesta tabela gerencia os dados)
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.admins enable row level security;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

drop policy if exists "admin lê a própria linha" on public.admins;
create policy "admin lê a própria linha" on public.admins
  for select to authenticated using (user_id = (select auth.uid()));

-- Instrutores
create table if not exists public.instrutores (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  area text not null check (area in ('esporte', 'arte_cultura')),
  telefone text,
  email text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

-- Turmas
create table if not exists public.turmas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  area text not null check (area in ('esporte', 'arte_cultura')),
  dias text,
  hora text,
  local text,
  instrutor_id uuid references public.instrutores (id) on delete set null,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

-- Alunos
create table if not exists public.alunos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  data_nascimento date,
  responsavel text,
  telefone text,
  observacoes text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

-- Matrículas: um aluno pode estar em várias turmas
create table if not exists public.matriculas (
  aluno_id uuid not null references public.alunos (id) on delete cascade,
  turma_id uuid not null references public.turmas (id) on delete cascade,
  primary key (aluno_id, turma_id)
);
create index if not exists matriculas_turma_idx on public.matriculas (turma_id);
create index if not exists turmas_instrutor_idx on public.turmas (instrutor_id);

-- Regras de acesso (RLS): só o administrador lê e altera.
-- Visitantes do site e qualquer outra conta não veem nada.
alter table public.instrutores enable row level security;
alter table public.turmas      enable row level security;
alter table public.alunos      enable row level security;
alter table public.matriculas  enable row level security;

drop policy if exists "admin gerencia instrutores" on public.instrutores;
create policy "admin gerencia instrutores" on public.instrutores
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "admin gerencia turmas" on public.turmas;
create policy "admin gerencia turmas" on public.turmas
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "admin gerencia alunos" on public.alunos;
create policy "admin gerencia alunos" on public.alunos
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "admin gerencia matriculas" on public.matriculas;
create policy "admin gerencia matriculas" on public.matriculas
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Libera as tabelas para a API do site (projetos novos do Supabase não
-- liberam sozinhos). Só usuários logados; as regras acima filtram o admin.
grant select, insert, update, delete on public.instrutores, public.turmas, public.alunos, public.matriculas to authenticated;
grant select on public.admins to authenticated;
grant execute on function public.is_admin() to authenticated;

-- Marca o usuário admin@nac.app como administrador
-- (precisa ter sido criado antes em Authentication → Users)
insert into public.admins (user_id)
select id from auth.users where email = 'admin@nac.app'
on conflict do nothing;

-- Confira: deve mostrar 1 linha
select u.email from public.admins a join auth.users u on u.id = a.user_id;
