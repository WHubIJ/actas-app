-- V16: etiquetas por usuario y dueño de la reunión (ADR-012). Fase de
-- EXPANSIÓN: solo añade; no quita nada de lo que el backend actual usa.
--
-- ADR-012 sustituye organización/equipo/membresía (ADR-003) por un modelo de
-- un solo usuario: la reunión pasa a ser de una persona (`usuario_id`) y se
-- agrupa con etiquetas que esa persona crea. Quitar `organizacion_id`, el
-- trigger de alta y las políticas RLS de Storage cambia a la vez lo que el
-- código Java lee y escribe, así que va en la migración V17 junto con el
-- refactor del backend. Esta migración deja el esquema compatible con el
-- código actual y con el nuevo.

-- ---------------------------------------------------------------------
-- 1. Dueño de la reunión
-- ---------------------------------------------------------------------

-- Nullable a propósito: las reuniones de la organización por defecto (V2)
-- no tienen OWNER del que heredarlo. Con el filtro `usuario_id = :usuario`
-- una fila sin dueño no la ve nadie (NULL nunca es igual a nada); V17 decide
-- qué hacer con ellas antes de poner NOT NULL.
-- `on delete cascade`: borrar la cuenta borra sus reuniones.
alter table reunion
    add column usuario_id uuid references auth.users(id) on delete cascade;

-- Hasta hoy cada organización tiene un único miembro, su OWNER (no existe
-- flujo de invitación), así que el dueño de cada reunión es ese OWNER.
update reunion r
set usuario_id = m.usuario_id
from membresia m
where m.organizacion_id = r.organizacion_id
  and m.rol = 'OWNER';

-- Puente temporal: el backend actual todavía inserta reuniones sin
-- `usuario_id`; entre desplegar esta migración y el refactor, el dueño se
-- deduce de la organización igual que en el backfill. Se elimina en V17.
create or replace function public.asignar_usuario_reunion()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.usuario_id is null then
    select m.usuario_id into new.usuario_id
    from membresia m
    where m.organizacion_id = new.organizacion_id
      and m.rol = 'OWNER';
  end if;
  return new;
end;
$$;

create trigger reunion_asignar_usuario
  before insert on reunion
  for each row execute function public.asignar_usuario_reunion();

create index ix_reunion_usuario on reunion (usuario_id);

-- Permite que reunion_etiqueta garantice con una FK compuesta que reunión y
-- etiqueta son de la misma persona (mismo patrón que equipo/organización en V2).
alter table reunion add constraint ux_reunion_id_usuario unique (id, usuario_id);

-- ---------------------------------------------------------------------
-- 2. Etiquetas
-- ---------------------------------------------------------------------

create table etiqueta (
    id          uuid primary key,
    usuario_id  uuid not null references auth.users(id) on delete cascade,
    nombre      text not null check (char_length(btrim(nombre)) between 1 and 40),
    creada_en   timestamptz not null default now(),
    constraint ux_etiqueta_id_usuario unique (id, usuario_id)
);

-- Sin distinguir mayúsculas ni espacios en los bordes: "Junta" y " junta"
-- son la misma etiqueta para su dueño.
create unique index ux_etiqueta_nombre_usuario
    on etiqueta (usuario_id, lower(btrim(nombre)));

create table reunion_etiqueta (
    reunion_id   uuid not null,
    etiqueta_id  uuid not null,
    usuario_id   uuid not null,
    primary key (reunion_id, etiqueta_id),
    foreign key (reunion_id, usuario_id)
        references reunion(id, usuario_id) on delete cascade,
    foreign key (etiqueta_id, usuario_id)
        references etiqueta(id, usuario_id) on delete cascade
);

-- Filtrar reuniones por etiqueta entra por aquí; la PK ya cubre la otra dirección.
create index ix_reunion_etiqueta_etiqueta on reunion_etiqueta (etiqueta_id);

-- Solo el backend (rol propietario, que se salta RLS) toca estas tablas. Con
-- RLS activo y sin políticas, la API REST de Supabase no las expone a anon ni
-- a authenticated.
alter table etiqueta enable row level security;
alter table reunion_etiqueta enable row level security;

-- ---------------------------------------------------------------------
-- 3. Conservar lo que ya había: cada equipo con reuniones pasa a ser una
-- etiqueta de su dueño y marca esas reuniones. Los equipos sin reuniones no
-- tenían uso (no hay UI ni entidad JPA) y se descartan en V17.
-- ---------------------------------------------------------------------

insert into etiqueta (id, usuario_id, nombre)
select gen_random_uuid(), m.usuario_id, left(btrim(e.nombre), 40)
from equipo e
join membresia m on m.organizacion_id = e.organizacion_id and m.rol = 'OWNER'
where btrim(e.nombre) <> ''
  and exists (select 1 from reunion r where r.equipo_id = e.id)
on conflict do nothing;

insert into reunion_etiqueta (reunion_id, etiqueta_id, usuario_id)
select r.id, t.id, r.usuario_id
from reunion r
join equipo e on e.id = r.equipo_id
join etiqueta t
  on t.usuario_id = r.usuario_id
 and lower(btrim(t.nombre)) = lower(btrim(left(btrim(e.nombre), 40)))
where r.usuario_id is not null
on conflict do nothing;
