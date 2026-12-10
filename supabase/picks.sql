-- Amigo secreto: ejecutar en Supabase > SQL Editor > Run
-- Las tablas quedan CERRADAS (sin acceso directo para anon); solo se usan las funciones de abajo.

create table if not exists picks (
  giver text primary key,
  receiver text not null check (receiver <> giver),
  created_at timestamptz not null default now()
);
create table if not exists absent (name text primary key);

alter table picks enable row level security;
alter table absent enable row level security;
revoke all on table picks, absent from anon, authenticated;

-- Guardar / cambiar a quién le regalo
create or replace function set_pick(p_giver text, p_receiver text) returns void
language sql security definer set search_path = public as $$
  insert into picks (giver, receiver) values (p_giver, p_receiver)
  on conflict (giver) do update set receiver = excluded.receiver, created_at = now();
$$;

-- Ver MI amigo secreto (solo devuelve el del nombre que se pide)
create or replace function get_my_pick(p_giver text) returns text
language sql stable security definer set search_path = public as $$
  select receiver from picks where giver = p_giver;
$$;

-- Marcar / desmarcar a alguien que ya no participa
create or replace function set_absent(p_name text, p_absent boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_absent then insert into absent (name) values (p_name) on conflict do nothing;
  else delete from absent where name = p_name;
  end if;
end $$;

-- Estado general SIN revelar parejas: listas separadas y ordenadas alfabéticamente
create or replace function pick_status() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'absent',     coalesce((select json_agg(name order by name) from absent), '[]'::json),
    'registered', coalesce((select json_agg(giver order by giver) from picks
                            where giver not in (select name from absent)), '[]'::json),
    'chosen',     coalesce((select json_agg(r order by r) from (
                              select distinct receiver r from picks
                              where giver not in (select name from absent)) t), '[]'::json)
  );
$$;

grant execute on function set_pick(text, text), get_my_pick(text), set_absent(text, boolean), pick_status()
  to anon, authenticated;
