-- =========================================================
-- App Rotina NAC · Agenda NAC
-- Compromissos com data, título, horário, local e descrição.
-- Aparecem para todos no calendário da página inicial; só o admin edita.
-- Aplicado automaticamente pelo GitHub (.github/workflows/supabase.yml).
-- =========================================================

create table if not exists public.agenda (
  id uuid primary key default gen_random_uuid(),
  data date not null,
  titulo text not null,
  horario text,
  local text,
  descricao text,
  criado_em timestamptz not null default now()
);
create index if not exists agenda_data_idx on public.agenda (data);

alter table public.agenda enable row level security;

drop policy if exists "todos veem a agenda" on public.agenda;
create policy "todos veem a agenda" on public.agenda
  for select to anon, authenticated using (true);

drop policy if exists "admin gerencia agenda" on public.agenda;
create policy "admin gerencia agenda" on public.agenda
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

grant select (id, data, titulo, horario, local, descricao) on public.agenda to anon;
grant select, insert, update, delete on public.agenda to authenticated;
