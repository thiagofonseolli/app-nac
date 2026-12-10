-- =========================================================
-- App Rotina NAC · funções internas não ficam abertas a visitantes
-- (o gerador de código só é usado pelo banco ao cadastrar alunos)
-- Aplicado automaticamente pelo GitHub (.github/workflows/supabase.yml).
-- =========================================================
revoke execute on function public.gerar_codigo_aluno()     from public, anon;
revoke execute on function public.alunos_definir_codigo()  from public, anon;
revoke execute on function public.alunos_manter_codigo()   from public, anon;
grant  execute on function public.gerar_codigo_aluno()     to authenticated;
