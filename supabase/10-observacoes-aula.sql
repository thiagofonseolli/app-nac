-- =========================================================
-- App Rotina NAC · observações de cada aluno em cada aula
-- (a coluna valores_maristas fica guardada, mas não aparece mais no painel)
-- Aplicado automaticamente pelo GitHub (.github/workflows/supabase.yml).
-- =========================================================
alter table public.aula_registros add column if not exists observacoes text;
