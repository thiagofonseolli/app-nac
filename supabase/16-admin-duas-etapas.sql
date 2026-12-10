-- =========================================================
-- App Rotina NAC · verificação em duas etapas do administrador
-- O banco só reconhece o administrador quando o login passou pela
-- senha E pelo código do app authenticator (nível "aal2" do Supabase).
-- Só com a senha (aal1), nenhuma regra de administrador vale: o painel
-- pede o código (ou, na primeira vez, o cadastro do authenticator).
-- Aplicado automaticamente pelo GitHub (.github/workflows/supabase.yml).
-- =========================================================
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select auth.jwt() ->> 'aal'), '') = 'aal2'
     and exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;
