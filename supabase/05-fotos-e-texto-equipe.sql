-- =========================================================
-- App Rotina NAC · fotos da equipe e texto sobre o NAC
-- Aplicado automaticamente pelo GitHub (.github/workflows/supabase.yml).
-- =========================================================

-- Foto de cada membro (endereço público da imagem no Storage)
alter table public.equipe add column if not exists foto_url text;
grant select (foto_url) on public.equipe to anon;

-- Textos editáveis do site (ex.: chave "equipe_intro" = texto sobre o NAC)
create table if not exists public.textos (
  chave text primary key,
  valor text,
  atualizado_em timestamptz not null default now()
);
alter table public.textos enable row level security;

drop policy if exists "todos leem textos" on public.textos;
create policy "todos leem textos" on public.textos
  for select to anon, authenticated using (true);

drop policy if exists "admin edita textos" on public.textos;
create policy "admin edita textos" on public.textos
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

grant select on public.textos to anon;
grant select, insert, update, delete on public.textos to authenticated;

-- Pasta pública de fotos (até 2 MB, só imagens). Qualquer um vê; só o admin envia/apaga.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('equipe', 'equipe', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "admin envia fotos da equipe" on storage.objects;
create policy "admin envia fotos da equipe" on storage.objects
  for insert to authenticated with check (bucket_id = 'equipe' and (select public.is_admin()));

drop policy if exists "admin altera fotos da equipe" on storage.objects;
create policy "admin altera fotos da equipe" on storage.objects
  for update to authenticated using (bucket_id = 'equipe' and (select public.is_admin()));

drop policy if exists "admin apaga fotos da equipe" on storage.objects;
create policy "admin apaga fotos da equipe" on storage.objects
  for delete to authenticated using (bucket_id = 'equipe' and (select public.is_admin()));

drop policy if exists "admin vê fotos da equipe" on storage.objects;
create policy "admin vê fotos da equipe" on storage.objects
  for select to authenticated using (bucket_id = 'equipe' and (select public.is_admin()));
