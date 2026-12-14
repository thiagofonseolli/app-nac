-- =========================================================
-- App Rotina NAC · Reserva de auditório/audiovisual (#/auditorio)
-- Atalho na página inicial leva a uma página que pede e-mail e código.
-- O administrador cadastra os pares e-mail + código no painel (aba
-- "Reserva de auditório/audiovisual"). Com acesso, a pessoa vê um calendário
-- e pede um dia (pré-reserva, amarelo para todos). O administrador aceita
-- (o dia fica vermelho e mostra "Reservado" + e-mail do responsável) ou recusa
-- (o dia fica livre de novo). Uma reserva por dia, o dia inteiro.
-- Visitantes não leem nenhuma tabela: só as funções reserva_auditorio,
-- reservar_auditorio e cancelar_pre_reserva, que conferem e-mail e código.
-- 10 tentativas erradas em 15 minutos bloqueiam o endereço por um tempo.
-- Aplicado automaticamente pelo GitHub (.github/workflows/supabase.yml).
-- =========================================================

-- Quem pode pedir reserva: e-mail + código
create table if not exists public.reserva_acessos (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(trim(email)) and email like '%_@_%'),
  codigo text not null,
  criado_em timestamptz not null default now()
);
alter table public.reserva_acessos enable row level security;
drop policy if exists "admin gerencia reserva_acessos" on public.reserva_acessos;
create policy "admin gerencia reserva_acessos" on public.reserva_acessos
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
grant select, insert, update, delete on public.reserva_acessos to authenticated;

-- Reservas: uma por dia. pendente = pré-reserva (amarelo); aceita = reservado (vermelho).
-- Recusar = apagar a linha (o dia fica livre).
create table if not exists public.reservas_auditorio (
  id uuid primary key default gen_random_uuid(),
  data date not null unique,
  email text not null,
  status text not null default 'pendente' check (status in ('pendente', 'aceita')),
  criado_em timestamptz not null default now(),
  decidido_em timestamptz
);
alter table public.reservas_auditorio enable row level security;
drop policy if exists "admin gerencia reservas_auditorio" on public.reservas_auditorio;
create policy "admin gerencia reservas_auditorio" on public.reservas_auditorio
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
grant select, insert, update, delete on public.reservas_auditorio to authenticated;

-- Tentativas erradas (fora da API pública)
create schema if not exists nac_controle;
create table if not exists nac_controle.reserva_tentativas (
  origem text not null,
  em timestamptz not null default now()
);
create index if not exists reserva_tentativas_idx on nac_controle.reserva_tentativas (origem, em);

-- Confere e-mail + código (com limite de tentativas). Devolve o e-mail normalizado
-- ou null se estiver errado. Só as funções abaixo usam.
create or replace function nac_controle.reserva_confere(p_email text, p_codigo text)
returns text language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_codigo text := upper(trim(coalesce(p_codigo, '')));
  v_origem text;
begin
  begin
    v_origem := split_part(coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''), ',', 1);
  exception when others then v_origem := '';
  end;
  v_origem := coalesce(nullif(trim(v_origem), ''), 'desconhecida');

  delete from nac_controle.reserva_tentativas where em < now() - interval '1 day';
  if (select count(*) from nac_controle.reserva_tentativas
      where origem = v_origem and em > now() - interval '15 minutes') >= 10 then
    raise exception 'Muitas tentativas com e-mail ou código errado. Aguarde 15 minutos e tente de novo.';
  end if;

  if v_email = '' or v_codigo = '' or not exists (
    select 1 from public.reserva_acessos a
    where a.email = v_email and upper(trim(a.codigo)) = v_codigo) then
    insert into nac_controle.reserva_tentativas (origem) values (v_origem);
    perform pg_sleep(0.4);
    return null;
  end if;
  return v_email;
end $$;
revoke execute on function nac_controle.reserva_confere(text, text) from public, anon, authenticated;

-- Calendário visto por quem tem acesso: dias pedidos e reservados.
-- E-mail aparece só nos dias reservados (aceitos) e nos pedidos da própria pessoa.
create or replace function nac_controle.reserva_calendario(p_email text)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('email', p_email, 'reservas', coalesce((
    select jsonb_agg(jsonb_build_object(
      'data', r.data, 'status', r.status,
      'minha', r.email = p_email,
      'email', case when r.status = 'aceita' or r.email = p_email then r.email end
    ) order by r.data)
    from public.reservas_auditorio r
    where r.data >= current_date - interval '1 year'), '[]'::jsonb));
$$;
revoke execute on function nac_controle.reserva_calendario(text) from public, anon, authenticated;

-- Entrar: devolve o calendário, ou null se e-mail/código estiverem errados.
create or replace function public.reserva_auditorio(p_email text, p_codigo text)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare v_email text;
begin
  v_email := nac_controle.reserva_confere(p_email, p_codigo);
  if v_email is null then return null; end if;
  return nac_controle.reserva_calendario(v_email);
end $$;

-- Pedir um dia (pré-reserva).
create or replace function public.reservar_auditorio(p_email text, p_codigo text, p_data date)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare v_email text;
begin
  v_email := nac_controle.reserva_confere(p_email, p_codigo);
  if v_email is null then return null; end if;
  if p_data is null or p_data < (now() at time zone 'America/Sao_Paulo')::date then
    raise exception 'Escolha hoje ou uma data futura.';
  end if;
  if p_data > (now() at time zone 'America/Sao_Paulo')::date + interval '2 years' then
    raise exception 'Escolha uma data dentro dos próximos dois anos.';
  end if;
  if (select count(*) from public.reservas_auditorio
      where email = v_email and status = 'pendente') >= 20 then
    raise exception 'Você já tem 20 pedidos aguardando a coordenação. Aguarde a resposta antes de pedir mais.';
  end if;
  begin
    insert into public.reservas_auditorio (data, email) values (p_data, v_email);
  exception when unique_violation then
    raise exception 'Esta data já foi pedida ou reservada. Escolha outro dia.';
  end;
  return nac_controle.reserva_calendario(v_email);
end $$;

-- Desistir de um pedido próprio que ainda está aguardando.
create or replace function public.cancelar_pre_reserva(p_email text, p_codigo text, p_data date)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare v_email text;
begin
  v_email := nac_controle.reserva_confere(p_email, p_codigo);
  if v_email is null then return null; end if;
  delete from public.reservas_auditorio
   where data = p_data and email = v_email and status = 'pendente';
  return nac_controle.reserva_calendario(v_email);
end $$;

revoke execute on function public.reserva_auditorio(text, text) from public;
revoke execute on function public.reservar_auditorio(text, text, date) from public;
revoke execute on function public.cancelar_pre_reserva(text, text, date) from public;
grant execute on function public.reserva_auditorio(text, text) to anon, authenticated;
grant execute on function public.reservar_auditorio(text, text, date) to anon, authenticated;
grant execute on function public.cancelar_pre_reserva(text, text, date) to anon, authenticated;
