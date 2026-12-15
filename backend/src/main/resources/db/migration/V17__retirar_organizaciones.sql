-- V17: retirar organización, equipo y membresía (ADR-012). Fase de CONTRACCIÓN:
-- solo es segura con el backend que ya usa `reunion.usuario_id` y no lee
-- `organizacion_id` (va en el mismo despliegue que ese refactor).

-- ---------------------------------------------------------------------
-- 0. Red de seguridad: no se pierde ni se deja sin dueño ninguna reunión.
-- Las de la organización por defecto (V2) no tenían OWNER del que heredar
-- `usuario_id` en V16. Hay que asignarlas a alguien o borrarlas a mano antes
-- de desplegar; la migración no decide por ti qué datos se tiran.
-- ---------------------------------------------------------------------
do $$
declare
  sin_dueno integer;
begin
  select count(*) into sin_dueno from reunion where usuario_id is null;
  if sin_dueno > 0 then
    raise exception
      'V17: % reunion(es) sin usuario_id (organización por defecto de V2). Asígnalas o bórralas antes de migrar.',
      sin_dueno;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 1. Puente de V16: el backend ya envía `usuario_id`.
-- ---------------------------------------------------------------------
drop trigger reunion_asignar_usuario on reunion;
drop function public.asignar_usuario_reunion();

-- ---------------------------------------------------------------------
-- 2. Storage: de "miembro de la organización dueña" a "dueño de la reunión".
-- Misma forma y mismos motivos que V12 (`security definer` para leer `reunion`
-- con su RLS; `exception when others` para denegar en vez de fallar con un
-- nombre de objeto que no empiece por un UUID). Las políticas se reapuntan
-- antes de borrar la función antigua, que ellas referencian.
-- ---------------------------------------------------------------------
create or replace function public.es_dueno_de_reunion_del_objeto(nombre_objeto text)
returns boolean
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  reunion_id uuid;
begin
  reunion_id := split_part(nombre_objeto, '/', 1)::uuid;

  return exists (
    select 1
    from public.reunion r
    where r.id = reunion_id
      and r.usuario_id = auth.uid()
  );
exception when others then
  return false;
end;
$$;

alter policy lectura_temporal_meeting_audio on storage.objects
  using (bucket_id = 'meeting_audio' and public.es_dueno_de_reunion_del_objeto(name));

alter policy borrado_temporal_meeting_audio on storage.objects
  using (bucket_id = 'meeting_audio' and public.es_dueno_de_reunion_del_objeto(name));

alter policy subida_temporal_meeting_audio on storage.objects
  with check (bucket_id = 'meeting_audio' and public.es_dueno_de_reunion_del_objeto(name));

drop function public.es_miembro_de_reunion_del_objeto(text);

-- ---------------------------------------------------------------------
-- 3. Reunión: dueño obligatorio, fuera organización y equipo.
-- ---------------------------------------------------------------------
alter table reunion
    alter column usuario_id set not null,
    drop constraint fk_reunion_equipo_misma_organizacion,
    drop column equipo_id,
    drop column organizacion_id;

-- ---------------------------------------------------------------------
-- 4. Alta de usuario: solo el perfil. Ya no se crea organización ni
-- membresía (sustituye a V3/V10/V11). El nombre de organización que el
-- registro todavía pueda mandar en los metadatos se ignora.
-- ---------------------------------------------------------------------
create or replace function public.gestionar_alta_usuario()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  insert into public.perfil (usuario_id, nombre, telefono)
  values (
    new.id,
    new.raw_user_meta_data ->> 'nombre',
    new.raw_user_meta_data ->> 'telefono'
  );

  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 5. Tablas de tenancy. Los equipos con reuniones ya pasaron a etiquetas
-- en V16; el resto no tenía uso (sin UI ni entidad JPA).
-- ---------------------------------------------------------------------
drop table miembro_equipo;
drop table equipo;
drop table membresia;
drop table organizacion;
