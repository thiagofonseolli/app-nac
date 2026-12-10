-- =========================================================
-- App Rotina NAC · aulas de cada turma
-- Cada aula lançada pelo painel. O número ("Aula 1, 2, 3...") é a ordem
-- das aulas da turma por data. Só o administrador vê e altera.
-- Aplicado automaticamente pelo GitHub (.github/workflows/supabase.yml).
-- =========================================================

create table if not exists public.aulas (
  id uuid primary key default gen_random_uuid(),
  turma_id uuid not null references public.turmas (id) on delete cascade,
  data date not null default current_date,
  criado_em timestamptz not null default now()
);
create index if not exists aulas_turma_idx on public.aulas (turma_id, data);

alter table public.aulas enable row level security;
drop policy if exists "admin gerencia aulas" on public.aulas;
create policy "admin gerencia aulas" on public.aulas
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

grant select, insert, update, delete on public.aulas to authenticated;
