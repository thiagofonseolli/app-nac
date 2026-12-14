-- =========================================================
-- App Rotina NAC · Reserva de auditório: horário e evento
-- Cada pedido agora informa horário (início e fim) e o nome do evento.
-- Pode haver mais de uma reserva no mesmo dia, desde que os horários não
-- se sobreponham (pedidos aguardando também ocupam o horário).
-- Aplicado automaticamente pelo GitHub (.github/workflows/supabase.yml).
-- =========================================================

alter table public.reservas_auditorio drop constraint if exists reservas_auditorio_data_key;
alter table public.reservas_auditorio add column if not exists hora_inicio time;
alter table public.reservas_auditorio add column if not exists hora_fim time;
alter table public.reservas_auditorio add column if not exists evento text;
-- Reservas antigas (de antes do horário) valem o dia inteiro
update public.reservas_auditorio set hora_inicio = '00:00' where hora_inicio is null;
update public.reservas_auditorio set hora_fim = '23:59' where hora_fim is null;
update public.reservas_auditorio set evento = 'Reserva do dia inteiro' where coalesce(trim(evento), '') = '';
alter table public.reservas_auditorio alter column hora_inicio set not null;
alter table public.reservas_auditorio alter column hora_fim set not null;
alter table public.reservas_auditorio alter column evento set not null;
alter table public.reservas_auditorio drop constraint if exists reservas_auditorio_horario_ok;
alter table public.reservas_auditorio add constraint reservas_auditorio_horario_ok check (hora_fim > hora_inicio);
create index if not exists reservas_auditorio_data_idx on public.reservas_auditorio (data, hora_inicio);

-- Calendário: cada reserva com id, horário e evento. E-mail só nas aceitas e nas da própria pessoa.
create or replace function nac_controle.reserva_calendario(p_email text)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('email', p_email, 'reservas', coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', r.id, 'data', r.data, 'status', r.status,
      'inicio', to_char(r.hora_inicio, 'HH24:MI'), 'fim', to_char(r.hora_fim, 'HH24:MI'),
      'evento', r.evento,
      'minha', r.email = p_email,
      'email', case when r.status = 'aceita' or r.email = p_email then r.email end
    ) order by r.data, r.hora_inicio)
    from public.reservas_auditorio r
    where r.data >= current_date - interval '1 year'), '[]'::jsonb));
$$;
revoke execute on function nac_controle.reserva_calendario(text) from public, anon, authenticated;

drop function if exists public.reservar_auditorio(text, text, date);
drop function if exists public.cancelar_pre_reserva(text, text, date);

-- Pedir um horário (pré-reserva).
create or replace function public.reservar_auditorio(p_email text, p_codigo text, p_data date,
  p_inicio time, p_fim time, p_evento text)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_email text;
  v_evento text := trim(coalesce(p_evento, ''));
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_conflito record;
begin
  v_email := nac_controle.reserva_confere(p_email, p_codigo);
  if v_email is null then return null; end if;
  if p_data is null or p_data < v_hoje then
    raise exception 'Escolha hoje ou uma data futura.';
  end if;
  if p_data > v_hoje + interval '2 years' then
    raise exception 'Escolha uma data dentro dos próximos dois anos.';
  end if;
  if p_inicio is null or p_fim is null or p_fim <= p_inicio then
    raise exception 'Informe o horário: o fim precisa ser depois do início.';
  end if;
  if v_evento = '' then
    raise exception 'Informe o nome do evento.';
  end if;
  if length(v_evento) > 120 then
    raise exception 'O nome do evento pode ter até 120 letras.';
  end if;
  if (select count(*) from public.reservas_auditorio
      where email = v_email and status = 'pendente') >= 20 then
    raise exception 'Você já tem 20 pedidos aguardando a coordenação. Aguarde a resposta antes de pedir mais.';
  end if;
  -- um pedido por vez para o mesmo dia, para não aceitar dois horários que se cruzam
  perform pg_advisory_xact_lock(hashtext('reserva_auditorio:' || p_data::text));
  select hora_inicio, hora_fim into v_conflito from public.reservas_auditorio
   where data = p_data and hora_inicio < p_fim and hora_fim > p_inicio
   order by hora_inicio limit 1;
  if found then
    raise exception 'Este horário se cruza com outro pedido ou reserva (das % às %). Escolha outro horário.',
      to_char(v_conflito.hora_inicio, 'HH24"h"MI'), to_char(v_conflito.hora_fim, 'HH24"h"MI');
  end if;
  insert into public.reservas_auditorio (data, email, hora_inicio, hora_fim, evento)
  values (p_data, v_email, p_inicio, p_fim, v_evento);
  return nac_controle.reserva_calendario(v_email);
end $$;

-- Desistir de um pedido próprio que ainda está aguardando.
create or replace function public.cancelar_pre_reserva(p_email text, p_codigo text, p_id uuid)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
declare v_email text;
begin
  v_email := nac_controle.reserva_confere(p_email, p_codigo);
  if v_email is null then return null; end if;
  delete from public.reservas_auditorio
   where id = p_id and email = v_email and status = 'pendente';
  return nac_controle.reserva_calendario(v_email);
end $$;

revoke execute on function public.reservar_auditorio(text, text, date, time, time, text) from public;
revoke execute on function public.cancelar_pre_reserva(text, text, uuid) from public;
grant execute on function public.reservar_auditorio(text, text, date, time, time, text) to anon, authenticated;
grant execute on function public.cancelar_pre_reserva(text, text, uuid) to anon, authenticated;
