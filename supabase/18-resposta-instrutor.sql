-- =========================================================
-- App Rotina NAC · resposta do instrutor às mensagens da família
-- O instrutor da turma responde na aba "Mensagens dos pais"; a família
-- vê a resposta junto da mensagem original, na área da família.
-- Quem responde e quando são preenchidos pelo banco (não pela tela).
-- Aplicado automaticamente pelo GitHub (.github/workflows/supabase.yml).
-- =========================================================

alter table public.mensagens_familia add column if not exists resposta text check (resposta is null or length(resposta) <= 2000);
alter table public.mensagens_familia add column if not exists respondida_em timestamptz;
alter table public.mensagens_familia add column if not exists respondida_por text;

-- O instrutor só altera "lida" e "resposta" (a regra de linha já limita às turmas dele)
grant update (lida, resposta) on public.mensagens_familia to authenticated;

create or replace function public.mensagens_familia_resposta()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.resposta is distinct from old.resposta then
    new.resposta := nullif(trim(coalesce(new.resposta, '')), '');
    if new.resposta is null then
      new.respondida_em := null; new.respondida_por := null;
    else
      new.respondida_em := now();
      new.respondida_por := coalesce((select nome from public.instrutores where user_id = (select auth.uid())), 'Coordenação NAC');
      new.lida := true;
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.mensagens_familia_resposta() from public, anon, authenticated;
drop trigger if exists mensagens_familia_resposta on public.mensagens_familia;
create trigger mensagens_familia_resposta before update on public.mensagens_familia
  for each row execute function public.mensagens_familia_resposta();

-- A família passa a ver a resposta junto da mensagem
create or replace function public.mensagens_da_familia(p_codigo text)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare v_aluno uuid := nac_controle.aluno_pelo_codigo(p_codigo);
begin
  if v_aluno is null then return null; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('turma_id', m.turma_id, 'texto', m.texto, 'lida', m.lida, 'criado_em', m.criado_em,
      'resposta', m.resposta, 'respondida_em', m.respondida_em, 'respondida_por', m.respondida_por) order by m.criado_em desc)
    from (select * from public.mensagens_familia where aluno_id = v_aluno order by criado_em desc limit 20) m), '[]'::jsonb);
end $$;
