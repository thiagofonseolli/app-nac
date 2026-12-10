-- =========================================================
-- App Rotina NAC · nome do instrutor na página inicial
-- Visitantes veem SÓ o nome do instrutor, e só de quem está
-- ligado a uma turma ativa. Telefone, e-mail etc. continuam restritos.
-- Aplicado automaticamente pelo GitHub (.github/workflows/supabase.yml).
-- =========================================================

grant select (instrutor_id) on public.turmas to anon;
grant select (id, nome) on public.instrutores to anon;

drop policy if exists "visitantes veem instrutores de turmas ativas" on public.instrutores;
create policy "visitantes veem instrutores de turmas ativas" on public.instrutores
  for select to anon
  using (exists (select 1 from public.turmas t where t.instrutor_id = instrutores.id and t.ativo));
