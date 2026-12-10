-- =========================================================
-- App Rotina NAC · página inicial pública
-- Libera para qualquer visitante SÓ estes dados das turmas:
-- nome, área, dias, horário e local. Alunos, instrutores e
-- matrículas continuam visíveis apenas para o administrador.
-- Aplicado automaticamente pelo GitHub (.github/workflows/supabase.yml).
-- =========================================================

-- Só as colunas públicas (sem instrutor, sem alunos)
grant select (id, nome, area, dias, hora, local) on public.turmas to anon;

-- Só turmas ativas
drop policy if exists "visitantes veem turmas ativas" on public.turmas;
create policy "visitantes veem turmas ativas" on public.turmas
  for select to anon using (ativo);
