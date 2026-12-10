-- =========================================================
-- App Rotina NAC · corrige a regra do script 11
-- A regra consultava turmas.ativo, coluna que visitantes não podem ler,
-- e o banco recusava a consulta. Agora a checagem é feita por uma função
-- do próprio banco, que só responde "sim/não".
-- Aplicado automaticamente pelo GitHub (.github/workflows/supabase.yml).
-- =========================================================

create or replace function public.instrutor_tem_turma_ativa(instrutor uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.turmas t where t.instrutor_id = instrutor and t.ativo);
$$;
revoke execute on function public.instrutor_tem_turma_ativa(uuid) from public;
grant execute on function public.instrutor_tem_turma_ativa(uuid) to anon, authenticated;

drop policy if exists "visitantes veem instrutores de turmas ativas" on public.instrutores;
create policy "visitantes veem instrutores de turmas ativas" on public.instrutores
  for select to anon
  using (public.instrutor_tem_turma_ativa(id));
