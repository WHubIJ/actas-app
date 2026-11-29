-- V15: revisión del acta (ADR-010).
--
-- Revisar no sobrescribe un resumen: guarda una versión nueva con origen
-- REVISADO y quién la hizo. Las filas existentes las generó la IA, de ahí el
-- default. `revisado_por` es el id de Supabase Auth, sin clave foránea a
-- auth.users, como el resto de referencias a usuarios.
alter table resumen
    add column origen text not null default 'IA',
    add column revisado_por uuid;
