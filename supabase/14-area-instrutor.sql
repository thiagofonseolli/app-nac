-- =========================================================
-- App Rotina NAC · área do instrutor (#/instrutor)
-- Cada instrutor entra com o próprio e-mail e senha, criados pelo
-- administrador no painel (aba Instrutores → "Criar acesso").
-- O instrutor só vê e altera as turmas atribuídas a ele: os alunos
-- dessas turmas (só leitura), as aulas, atividades, presenças,
-- avaliações e observações. Garantido aqui pelas regras (RLS).
-- Aplicado automaticamente pelo GitHub (.github/workflows/supabase.yml).
-- =========================================================

-- Quem executa este script precisa poder criar usuários de login
do $$ begin
  if not has_table_privilege(current_user, 'auth.users', 'insert')
     or not has_table_privilege(current_user, 'auth.identities', 'insert') then
    raise exception 'O usuário que aplica os scripts não pode criar logins (auth.users).';
  end if;
end $$;

create extension if not exists pgcrypto with schema extensions;

-- Login do instrutor (só o administrador altera estas colunas)
alter table public.instrutores add column if not exists user_id uuid unique references auth.users (id) on delete set null;
alter table public.instrutores add column if not exists acesso_email text;

-- ---------- Funções usadas pelas regras ----------
create or replace function public.meu_instrutor_id()
returns uuid language sql stable security definer set search_path = ''
as $$ select id from public.instrutores where user_id = (select auth.uid()) and user_id is not null; $$;

create or replace function public.instrutor_da_turma(p_turma uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.turmas t join public.instrutores i on i.id = t.instrutor_id
                 where t.id = p_turma and i.user_id is not null and i.user_id = (select auth.uid()));
$$;

create or replace function public.instrutor_do_aluno(p_aluno uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.matriculas m where m.aluno_id = p_aluno and public.instrutor_da_turma(m.turma_id));
$$;

create or replace function public.instrutor_da_aula(p_aula uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.aulas a where a.id = p_aula and public.instrutor_da_turma(a.turma_id)); $$;

-- aluno matriculado na turma daquela aula
create or replace function public.instrutor_aula_aluno(p_aula uuid, p_aluno uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.aulas a join public.matriculas m on m.turma_id = a.turma_id
                 where a.id = p_aula and m.aluno_id = p_aluno and public.instrutor_da_turma(a.turma_id));
$$;

create or replace function public.instrutor_atividade_aluno(p_atividade uuid, p_aluno uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.aula_atividades x where x.id = p_atividade and public.instrutor_aula_aluno(x.aula_id, p_aluno));
$$;

revoke execute on function public.meu_instrutor_id(), public.instrutor_da_turma(uuid), public.instrutor_do_aluno(uuid),
  public.instrutor_da_aula(uuid), public.instrutor_aula_aluno(uuid, uuid), public.instrutor_atividade_aluno(uuid, uuid) from public, anon;
grant execute on function public.meu_instrutor_id(), public.instrutor_da_turma(uuid), public.instrutor_do_aluno(uuid),
  public.instrutor_da_aula(uuid), public.instrutor_aula_aluno(uuid, uuid), public.instrutor_atividade_aluno(uuid, uuid) to authenticated;

-- ---------- Regras do instrutor ----------
drop policy if exists "instrutor vê o próprio cadastro" on public.instrutores;
create policy "instrutor vê o próprio cadastro" on public.instrutores
  for select to authenticated using (user_id is not null and user_id = (select auth.uid()));

drop policy if exists "instrutor vê suas turmas" on public.turmas;
create policy "instrutor vê suas turmas" on public.turmas
  for select to authenticated using (public.instrutor_da_turma(id));

drop policy if exists "instrutor vê matrículas de suas turmas" on public.matriculas;
create policy "instrutor vê matrículas de suas turmas" on public.matriculas
  for select to authenticated using (public.instrutor_da_turma(turma_id));

drop policy if exists "instrutor vê alunos de suas turmas" on public.alunos;
create policy "instrutor vê alunos de suas turmas" on public.alunos
  for select to authenticated using (public.instrutor_do_aluno(id));

drop policy if exists "instrutor gerencia aulas de suas turmas" on public.aulas;
create policy "instrutor gerencia aulas de suas turmas" on public.aulas
  for all to authenticated using (public.instrutor_da_turma(turma_id)) with check (public.instrutor_da_turma(turma_id));

drop policy if exists "instrutor gerencia atividades de suas aulas" on public.aula_atividades;
create policy "instrutor gerencia atividades de suas aulas" on public.aula_atividades
  for all to authenticated using (public.instrutor_da_aula(aula_id)) with check (public.instrutor_da_aula(aula_id));

drop policy if exists "instrutor gerencia registros de suas aulas" on public.aula_registros;
create policy "instrutor gerencia registros de suas aulas" on public.aula_registros
  for all to authenticated using (public.instrutor_aula_aluno(aula_id, aluno_id)) with check (public.instrutor_aula_aluno(aula_id, aluno_id));

drop policy if exists "instrutor gerencia avaliações de suas aulas" on public.atividade_avaliacoes;
create policy "instrutor gerencia avaliações de suas aulas" on public.atividade_avaliacoes
  for all to authenticated using (public.instrutor_atividade_aluno(atividade_id, aluno_id)) with check (public.instrutor_atividade_aluno(atividade_id, aluno_id));

-- ---------- Acesso criado pelo administrador ----------
create or replace function public.definir_acesso_instrutor(p_instrutor uuid, p_email text, p_senha text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid;
  v_email text := lower(trim(coalesce(p_email, '')));
  v_hash text;
begin
  if not public.is_admin() then raise exception 'Só o administrador pode criar acessos.'; end if;
  if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then raise exception 'E-mail inválido.'; end if;
  if length(coalesce(p_senha, '')) < 8 then raise exception 'A senha precisa ter pelo menos 8 caracteres.'; end if;
  select user_id into v_user from public.instrutores where id = p_instrutor;
  if not found then raise exception 'Instrutor não encontrado.'; end if;
  if exists (select 1 from auth.users u where lower(u.email) = v_email and u.id is distinct from v_user) then
    raise exception 'Este e-mail já é usado por outro acesso.';
  end if;
  v_hash := extensions.crypt(p_senha, extensions.gen_salt('bf'));
  if v_user is null then
    v_user := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                            raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                            confirmation_token, recovery_token, email_change_token_new, email_change,
                            email_change_token_current, reauthentication_token, phone_change, phone_change_token)
    values ('00000000-0000-0000-0000-000000000000', v_user, 'authenticated', 'authenticated', v_email, v_hash, now(),
            '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(),
            '', '', '', '', '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_user, v_user::text,
            jsonb_build_object('sub', v_user::text, 'email', v_email, 'email_verified', true), 'email', now(), now(), now());
  else
    update auth.users set email = v_email, encrypted_password = v_hash, updated_at = now() where id = v_user;
    update auth.identities set identity_data = identity_data || jsonb_build_object('email', v_email), updated_at = now()
      where user_id = v_user and provider = 'email';
  end if;
  update public.instrutores set user_id = v_user, acesso_email = v_email where id = p_instrutor;
end $$;

create or replace function public.remover_acesso_instrutor(p_instrutor uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_user uuid;
begin
  if not public.is_admin() then raise exception 'Só o administrador pode remover acessos.'; end if;
  select user_id into v_user from public.instrutores where id = p_instrutor;
  update public.instrutores set user_id = null, acesso_email = null where id = p_instrutor;
  if v_user is not null and not exists (select 1 from public.admins where user_id = v_user) then
    delete from auth.users where id = v_user;
  end if;
end $$;

-- Instrutor excluído do cadastro: o login dele some junto
create or replace function public.apagar_login_do_instrutor()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if old.user_id is not null and not exists (select 1 from public.admins where user_id = old.user_id) then
    delete from auth.users where id = old.user_id;
  end if;
  return old;
end $$;
drop trigger if exists instrutores_apaga_login on public.instrutores;
create trigger instrutores_apaga_login after delete on public.instrutores
  for each row execute function public.apagar_login_do_instrutor();

revoke execute on function public.definir_acesso_instrutor(uuid, text, text), public.remover_acesso_instrutor(uuid),
  public.apagar_login_do_instrutor() from public, anon;
grant execute on function public.definir_acesso_instrutor(uuid, text, text), public.remover_acesso_instrutor(uuid) to authenticated;
