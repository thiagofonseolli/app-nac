-- =========================================================
-- App Rotina NAC · une as áreas "arte" e "cultura" em "arte_cultura"
-- (aparece no app como "Arte e Cultura").
-- Rode uma vez no Supabase: SQL Editor → New query → cole tudo → Run.
-- =========================================================

alter table public.turmas      drop constraint if exists turmas_area_check;
alter table public.instrutores drop constraint if exists instrutores_area_check;

update public.turmas      set area = 'arte_cultura' where area in ('arte', 'cultura');
update public.instrutores set area = 'arte_cultura' where area in ('arte', 'cultura');

alter table public.turmas      add constraint turmas_area_check      check (area in ('esporte', 'arte_cultura'));
alter table public.instrutores add constraint instrutores_area_check check (area in ('esporte', 'arte_cultura'));
