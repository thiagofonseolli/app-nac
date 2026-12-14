-- =========================================================
-- App Rotina NAC · Solicitação de vaga nas turmas
-- Na página inicial, o popup de cada turma tem o botão "Solicitar vaga":
-- o visitante informa o nome do estudante e um telefone com DDD.
-- O pedido chega na aba "Solicitações de vaga" do painel do administrador,
-- que marca como contatado ou exclui.
-- Visitantes não leem a tabela: só gravam pela função solicitar_vaga, que
-- confere os dados e limita a 5 pedidos por hora por endereço.
-- Aplicado automaticamente pelo GitHub (.github/workflows/supabase.yml).
-- =========================================================

create table if not exists public.solicitacoes_vaga (
  id uuid primary key default gen_random_uuid(),
  turma_id uuid references public.turmas(id) on delete set null,
  turma_nome text not null,
  estudante text not null check (length(estudante) between 2 and 120),
  telefone text not null check (telefone ~ '^\(\d{2}\) \d{5}-\d{4}$'),
  status text not null default 'nova' check (status in ('nova', 'contatado')),
  origem text,
  criado_em timestamptz not null default now(),
  contatado_em timestamptz
);
create index if not exists solicitacoes_vaga_criado_idx on public.solicitacoes_vaga (criado_em desc);
alter table public.solicitacoes_vaga enable row level security;
drop policy if exists "admin gerencia solicitacoes_vaga" on public.solicitacoes_vaga;
create policy "admin gerencia solicitacoes_vaga" on public.solicitacoes_vaga
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
grant select, update, delete on public.solicitacoes_vaga to authenticated;

create or replace function public.solicitar_vaga(p_turma uuid, p_estudante text, p_telefone text)
returns void language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_nome text := regexp_replace(trim(coalesce(p_estudante, '')), '\s+', ' ', 'g');
  v_digitos text := regexp_replace(coalesce(p_telefone, ''), '\D', '', 'g');
  v_turma text;
  v_origem text;
begin
  select nome into v_turma from public.turmas where id = p_turma and ativo;
  if v_turma is null then raise exception 'Turma não encontrada.'; end if;
  if length(v_nome) < 2 then raise exception 'Informe o nome do estudante.'; end if;
  if length(v_nome) > 120 then raise exception 'O nome do estudante pode ter até 120 letras.'; end if;
  if length(v_digitos) <> 11 or substr(v_digitos, 1, 1) = '0' or substr(v_digitos, 3, 1) <> '9' then
    raise exception 'Informe o telefone com DDD no formato (XX) XXXXX-XXXX.';
  end if;

  begin
    v_origem := split_part(coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''), ',', 1);
  exception when others then v_origem := '';
  end;
  v_origem := coalesce(nullif(trim(v_origem), ''), 'desconhecida');
  if (select count(*) from public.solicitacoes_vaga
      where origem = v_origem and criado_em > now() - interval '1 hour') >= 5 then
    raise exception 'Muitos pedidos em pouco tempo. Aguarde uma hora e tente de novo.';
  end if;
  if exists (select 1 from public.solicitacoes_vaga
      where turma_id = p_turma and lower(estudante) = lower(v_nome) and status = 'nova') then
    raise exception 'Já recebemos um pedido de vaga de % para esta turma. A coordenação vai entrar em contato.', v_nome;
  end if;

  insert into public.solicitacoes_vaga (turma_id, turma_nome, estudante, telefone, origem)
  values (p_turma, v_turma, v_nome,
    format('(%s) %s-%s', substr(v_digitos, 1, 2), substr(v_digitos, 3, 5), substr(v_digitos, 8, 4)), v_origem);
end $$;
revoke execute on function public.solicitar_vaga(uuid, text, text) from public;
grant execute on function public.solicitar_vaga(uuid, text, text) to anon, authenticated;
