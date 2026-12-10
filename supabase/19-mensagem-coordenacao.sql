-- =========================================================
-- App Rotina NAC · mensagem da família à coordenação
-- Mesmo modelo da mensagem ao instrutor: a família envia com o código do
-- aluno; a mensagem chega na aba "Mensagens" do painel do administrador,
-- que marca como lida e responde. O instrutor não vê estas mensagens.
-- Aplicado automaticamente pelo GitHub (.github/workflows/supabase.yml).
-- =========================================================

alter table public.mensagens_familia add column if not exists destino text not null default 'instrutor';
alter table public.mensagens_familia drop constraint if exists mensagens_familia_destino_check;
alter table public.mensagens_familia add constraint mensagens_familia_destino_check
  check (destino in ('instrutor', 'coordenacao') and (destino = 'coordenacao' or turma_id is not null));
alter table public.mensagens_familia alter column turma_id drop not null;

-- O instrutor continua vendo só as mensagens para ele, das turmas dele
drop policy if exists "instrutor lê mensagens de suas turmas" on public.mensagens_familia;
create policy "instrutor lê mensagens de suas turmas" on public.mensagens_familia
  for select to authenticated using (destino = 'instrutor' and public.instrutor_da_turma(turma_id));
drop policy if exists "instrutor marca mensagens como lidas" on public.mensagens_familia;
create policy "instrutor marca mensagens como lidas" on public.mensagens_familia
  for update to authenticated using (destino = 'instrutor' and public.instrutor_da_turma(turma_id))
  with check (destino = 'instrutor' and public.instrutor_da_turma(turma_id));

create or replace function public.enviar_mensagem_coordenacao(p_codigo text, p_texto text)
returns void language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_aluno uuid := nac_controle.aluno_pelo_codigo(p_codigo);
  v_texto text := trim(coalesce(p_texto, ''));
begin
  if v_aluno is null then raise exception 'Código não encontrado.'; end if;
  if v_texto = '' then raise exception 'Escreva a mensagem.'; end if;
  if length(v_texto) > 2000 then raise exception 'A mensagem pode ter até 2000 caracteres.'; end if;
  if (select count(*) from public.mensagens_familia where aluno_id = v_aluno and criado_em > now() - interval '1 day') >= 10 then
    raise exception 'Limite de 10 mensagens por dia atingido. Tente amanhã.';
  end if;
  insert into public.mensagens_familia (aluno_id, turma_id, texto, destino) values (v_aluno, null, v_texto, 'coordenacao');
end $$;
revoke execute on function public.enviar_mensagem_coordenacao(text, text) from public;
grant execute on function public.enviar_mensagem_coordenacao(text, text) to anon, authenticated;

create or replace function public.mensagens_da_familia(p_codigo text)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare v_aluno uuid := nac_controle.aluno_pelo_codigo(p_codigo);
begin
  if v_aluno is null then return null; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('destino', m.destino, 'turma_id', m.turma_id, 'texto', m.texto, 'lida', m.lida,
      'criado_em', m.criado_em, 'resposta', m.resposta, 'respondida_em', m.respondida_em, 'respondida_por', m.respondida_por) order by m.criado_em desc)
    from (select * from public.mensagens_familia where aluno_id = v_aluno order by criado_em desc limit 30) m), '[]'::jsonb);
end $$;
