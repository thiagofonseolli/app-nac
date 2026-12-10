-- =========================================================
-- App Rotina NAC · código único de cada aluno (para a família)
-- Formato: 4 letras + 4 números, ex.: KDRM4827. Guardado em maiúsculas;
-- ao conferir um código digitado, compare com upper(...).
-- Sem as letras I e O, para não confundir com 1 e 0.
-- Só o administrador vê (mesmas regras da tabela alunos).
-- Aplicado automaticamente pelo GitHub (.github/workflows/supabase.yml).
-- =========================================================

create or replace function public.gerar_codigo_aluno()
returns text
language plpgsql volatile set search_path = ''
as $$
declare
  letras constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ';   -- 24 letras (sem I e O)
  b bytea := uuid_send(gen_random_uuid());              -- bytes aleatórios seguros
  codigo text := '';
begin
  for i in 0..3 loop
    codigo := codigo || substr(letras, 1 + (get_byte(b, i) % 24), 1);
  end loop;
  for i in 4..7 loop
    codigo := codigo || (get_byte(b, i) % 10)::text;
  end loop;
  return codigo;
end;
$$;

alter table public.alunos add column if not exists codigo text;

-- Gera o código ao cadastrar (e garante que não repete)
create or replace function public.alunos_definir_codigo()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.codigo is null or new.codigo = '' then
    loop
      new.codigo := public.gerar_codigo_aluno();
      exit when not exists (select 1 from public.alunos where codigo = new.codigo);
    end loop;
  else
    new.codigo := upper(new.codigo);
  end if;
  return new;
end;
$$;

drop trigger if exists alunos_codigo on public.alunos;
create trigger alunos_codigo before insert on public.alunos
  for each row execute function public.alunos_definir_codigo();

-- Alunos já cadastrados recebem o código agora
do $$
declare r record; c text;
begin
  for r in select id from public.alunos where codigo is null loop
    loop
      c := public.gerar_codigo_aluno();
      exit when not exists (select 1 from public.alunos where codigo = c);
    end loop;
    update public.alunos set codigo = c where id = r.id;
  end loop;
end;
$$;

alter table public.alunos alter column codigo set not null;
alter table public.alunos drop constraint if exists alunos_codigo_formato;
alter table public.alunos add constraint alunos_codigo_formato check (codigo ~ '^[A-Z]{4}[0-9]{4}$');
create unique index if not exists alunos_codigo_unico on public.alunos (codigo);

-- O código não muda depois de criado (nem pelo painel)
create or replace function public.alunos_manter_codigo()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.codigo := old.codigo;
  return new;
end;
$$;
drop trigger if exists alunos_codigo_fixo on public.alunos;
create trigger alunos_codigo_fixo before update on public.alunos
  for each row execute function public.alunos_manter_codigo();

