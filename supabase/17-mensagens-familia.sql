-- =========================================================
-- App Rotina NAC · mensagens da família para o instrutor
-- A família envia pela área da família (com o código do aluno), escolhendo
-- a turma. A mensagem vai para o instrutor daquela turma, na aba
-- "Mensagens dos pais" da área do instrutor. Cada instrutor só lê as
-- mensagens das turmas dele (RLS). A família não lê a tabela: envia e vê
-- as próprias mensagens só pelas funções abaixo, que exigem o código.
-- Aplicado automaticamente pelo GitHub (.github/workflows/supabase.yml).
-- =========================================================

create table if not exists public.mensagens_familia (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null references public.alunos (id) on delete cascade,
  turma_id uuid not null references public.turmas (id) on delete cascade,
  texto text not null check (length(texto) between 1 and 2000),
  lida boolean not null default false,
  criado_em timestamptz not null default now()
);
create index if not exists mensagens_familia_turma_idx on public.mensagens_familia (turma_id, criado_em desc);
create index if not exists mensagens_familia_aluno_idx on public.mensagens_familia (aluno_id, criado_em desc);

alter table public.mensagens_familia enable row level security;
drop policy if exists "admin gerencia mensagens" on public.mensagens_familia;
create policy "admin gerencia mensagens" on public.mensagens_familia
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "instrutor lê mensagens de suas turmas" on public.mensagens_familia;
create policy "instrutor lê mensagens de suas turmas" on public.mensagens_familia
  for select to authenticated using (public.instrutor_da_turma(turma_id));
drop policy if exists "instrutor marca mensagens como lidas" on public.mensagens_familia;
create policy "instrutor marca mensagens como lidas" on public.mensagens_familia
  for update to authenticated using (public.instrutor_da_turma(turma_id)) with check (public.instrutor_da_turma(turma_id));

grant select, insert, update, delete on public.mensagens_familia to authenticated;
revoke update on public.mensagens_familia from authenticated;
grant update (lida) on public.mensagens_familia to authenticated;

-- Aluno dono do código, com o mesmo bloqueio de códigos errados da área da família
create or replace function nac_controle.aluno_pelo_codigo(p_codigo text)
returns uuid language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_codigo text := upper(regexp_replace(coalesce(p_codigo, ''), '[^A-Za-z0-9]', '', 'g'));
  v_origem text;
  v_id uuid;
begin
  begin
    v_origem := split_part(coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''), ',', 1);
  exception when others then v_origem := '';
  end;
  v_origem := coalesce(nullif(trim(v_origem), ''), 'desconhecida');
  if (select count(*) from nac_controle.familia_tentativas
      where origem = v_origem and em > now() - interval '15 minutes') >= 10 then
    raise exception 'Muitas tentativas com código errado. Aguarde 15 minutos e tente de novo.';
  end if;
  if v_codigo ~ '^[A-Z]{4}[0-9]{4}$' then
    select id into v_id from public.alunos where codigo = v_codigo;
  end if;
  if v_id is null then
    insert into nac_controle.familia_tentativas (origem) values (v_origem);
    perform pg_sleep(0.4);
  end if;
  return v_id;
end $$;
revoke execute on function nac_controle.aluno_pelo_codigo(text) from public, anon, authenticated;

create or replace function public.enviar_mensagem_familia(p_codigo text, p_turma uuid, p_texto text)
returns void language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_aluno uuid := nac_controle.aluno_pelo_codigo(p_codigo);
  v_texto text := trim(coalesce(p_texto, ''));
begin
  if v_aluno is null then raise exception 'Código não encontrado.'; end if;
  if v_texto = '' then raise exception 'Escreva a mensagem.'; end if;
  if length(v_texto) > 2000 then raise exception 'A mensagem pode ter até 2000 caracteres.'; end if;
  if not exists (select 1 from public.matriculas where aluno_id = v_aluno and turma_id = p_turma) then
    raise exception 'Turma inválida para este estudante.';
  end if;
  if (select count(*) from public.mensagens_familia where aluno_id = v_aluno and criado_em > now() - interval '1 day') >= 10 then
    raise exception 'Limite de 10 mensagens por dia atingido. Tente amanhã.';
  end if;
  insert into public.mensagens_familia (aluno_id, turma_id, texto) values (v_aluno, p_turma, v_texto);
end $$;

create or replace function public.mensagens_da_familia(p_codigo text)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare v_aluno uuid := nac_controle.aluno_pelo_codigo(p_codigo);
begin
  if v_aluno is null then return null; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('turma_id', m.turma_id, 'texto', m.texto, 'lida', m.lida, 'criado_em', m.criado_em) order by m.criado_em desc)
    from (select * from public.mensagens_familia where aluno_id = v_aluno order by criado_em desc limit 20) m), '[]'::jsonb);
end $$;

revoke execute on function public.enviar_mensagem_familia(text, uuid, text), public.mensagens_da_familia(text) from public;
grant execute on function public.enviar_mensagem_familia(text, uuid, text), public.mensagens_da_familia(text) to anon, authenticated;
