-- =========================================================
-- App Rotina NAC · área da família (#/familia)
-- A família digita o código do aluno (4 letras + 4 números) e vê só a
-- presença e as avaliações daquele aluno. Nada de tabela fica aberto:
-- a única porta é a função dados_da_familia(codigo), que devolve apenas
-- os dados do aluno dono do código. Muitos códigos errados seguidos do
-- mesmo endereço bloqueiam novas tentativas por 15 minutos.
-- Aplicado automaticamente pelo GitHub (.github/workflows/supabase.yml).
-- =========================================================

create schema if not exists nac_controle;
create table if not exists nac_controle.familia_tentativas (
  origem text not null,
  em timestamptz not null default now()
);
create index if not exists familia_tentativas_idx on nac_controle.familia_tentativas (origem, em);

create or replace function public.dados_da_familia(p_codigo text)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_codigo text := upper(regexp_replace(coalesce(p_codigo, ''), '[^A-Za-z0-9]', '', 'g'));
  v_origem text;
  v_aluno record;
  v_res jsonb;
begin
  begin
    v_origem := split_part(coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''), ',', 1);
  exception when others then v_origem := '';
  end;
  v_origem := coalesce(nullif(trim(v_origem), ''), 'desconhecida');

  delete from nac_controle.familia_tentativas where em < now() - interval '1 day';
  if (select count(*) from nac_controle.familia_tentativas
      where origem = v_origem and em > now() - interval '15 minutes') >= 10 then
    raise exception 'Muitas tentativas com código errado. Aguarde 15 minutos e tente de novo.';
  end if;

  if v_codigo ~ '^[A-Z]{4}[0-9]{4}$' then
    select id, nome into v_aluno from public.alunos where codigo = v_codigo;
  end if;
  if v_aluno.id is null then
    insert into nac_controle.familia_tentativas (origem) values (v_origem);
    perform pg_sleep(0.4);
    return null;
  end if;

  select jsonb_build_object(
    'nome', v_aluno.nome,
    'turmas', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'nome', t.nome) order by t.nome)
      from public.matriculas m join public.turmas t on t.id = m.turma_id
      where m.aluno_id = v_aluno.id), '[]'::jsonb),
    'aulas', coalesce((
      select jsonb_agg(jsonb_build_object(
        'turma_id', a.turma_id, 'numero', a.numero, 'data', a.data,
        'presenca', r.presenca, 'socioemocional', r.socioemocional,
        'atividades', coalesce((
          select jsonb_agg(jsonb_build_object('codigo', 'A' || x.n, 'descricao', x.descricao, 'status', av.status) order by x.n)
          from (select at.id, at.descricao, row_number() over (order by at.criado_em) as n
                from public.aula_atividades at where at.aula_id = a.id) x
          left join public.atividade_avaliacoes av on av.atividade_id = x.id and av.aluno_id = v_aluno.id), '[]'::jsonb)
      ) order by a.data desc, a.numero desc)
      from (select au.*, row_number() over (partition by au.turma_id order by au.data, au.criado_em) as numero
            from public.aulas au
            where au.turma_id in (select turma_id from public.matriculas where aluno_id = v_aluno.id)) a
      left join public.aula_registros r on r.aula_id = a.id and r.aluno_id = v_aluno.id), '[]'::jsonb)
  ) into v_res;
  return v_res;
end $$;

revoke execute on function public.dados_da_familia(text) from public;
grant execute on function public.dados_da_familia(text) to anon, authenticated;
