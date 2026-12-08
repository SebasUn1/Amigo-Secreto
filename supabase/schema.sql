-- Pegar en Supabase > SQL Editor > Run
create table if not exists wishes (
  id uuid primary key default gen_random_uuid(),
  owner text not null,
  title text not null,
  url text,
  note text,
  reserved_by text,
  created_at timestamptz not null default now()
);

alter table wishes enable row level security;

-- App entre amigos: cualquiera con el link puede leer/escribir.
create policy "lectura publica" on wishes for select using (true);
create policy "insertar publico" on wishes for insert with check (true);
create policy "actualizar publico" on wishes for update using (true);
create policy "borrar publico" on wishes for delete using (true);

-- Permisos de tabla (necesarios en proyectos nuevos de Supabase)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.wishes to anon, authenticated;
