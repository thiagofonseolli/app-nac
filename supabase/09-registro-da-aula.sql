-- =========================================================
-- App Rotina NAC · registro de cada aula
-- Atividades do dia (A1, A2, A3... pela ordem) e, para cada aluno:
-- presença, valores maristas, habilidades socioemocionais e a
-- avaliação de cada atividade. Só o administrador vê e altera.
-- Aplicado automaticamente pelo GitHub (.github/workflows/supabase.yml).
-- =========================================================

-- Atividades do dia
create table if not exists public.aula_atividades (
  id uuid primary key default gen_random_uuid(),
  aula_id uuid not null references public.aulas (id) on delete cascade,
  descricao text not null,
  criado_em timestamptz not null default now()
);
create index if not exists aula_atividades_aula_idx on public.aula_atividades (aula_id, criado_em);

-- Presença, valores maristas e habilidades socioemocionais (um por aluno e aula)
create table if not exists public.aula_registros (
  aula_id uuid not null references public.aulas (id) on delete cascade,
  aluno_id uuid not null references public.alunos (id) on delete cascade,
  presenca text check (presenca in ('presenca', 'falta')),
  valores_maristas text check (valores_maristas in ('iniciando', 'em_consolidacao', 'consolidado')),
  socioemocional text check (socioemocional in ('iniciando', 'em_consolidacao', 'consolidado')),
  atualizado_em timestamptz not null default now(),
  primary key (aula_id, aluno_id)
);
create index if not exists aula_registros_aluno_idx on public.aula_registros (aluno_id);

-- Avaliação de cada atividade por aluno
create table if not exists public.atividade_avaliacoes (
  atividade_id uuid not null references public.aula_atividades (id) on delete cascade,
  aluno_id uuid not null references public.alunos (id) on delete cascade,
  status text not null check (status in ('em_desenvolvimento', 'consolidado')),
  atualizado_em timestamptz not null default now(),
  primary key (atividade_id, aluno_id)
);
create index if not exists atividade_avaliacoes_aluno_idx on public.atividade_avaliacoes (aluno_id);

alter table public.aula_atividades      enable row level security;
alter table public.aula_registros       enable row level security;
alter table public.atividade_avaliacoes enable row level security;

drop policy if exists "admin gerencia atividades" on public.aula_atividades;
create policy "admin gerencia atividades" on public.aula_atividades
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "admin gerencia registros" on public.aula_registros;
create policy "admin gerencia registros" on public.aula_registros
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "admin gerencia avaliacoes" on public.atividade_avaliacoes;
create policy "admin gerencia avaliacoes" on public.atividade_avaliacoes
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

grant select, insert, update, delete on public.aula_atividades, public.aula_registros, public.atividade_avaliacoes to authenticated;
