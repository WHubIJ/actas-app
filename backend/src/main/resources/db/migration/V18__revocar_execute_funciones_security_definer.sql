-- V18: quitar EXECUTE innecesario a las funciones `security definer` de `public`
-- (avisos 0028 y 0029 del asesor de seguridad de Supabase). PostgREST expone toda
-- función de `public` como `/rest/v1/rpc/<nombre>`, y por defecto Postgres da
-- EXECUTE a PUBLIC, así que `anon` y `authenticated` podían llamarlas.

-- `es_dueno_de_reunion_del_objeto` la evalúan las políticas de `storage.objects`
-- con el rol de quien consulta, y esas políticas son solo para `authenticated`:
-- a ese rol hay que dejárselo, o el audio dejaría de ser accesible. `anon` no
-- tiene política de Storage sobre `meeting_audio`, no la necesita.
revoke execute on function public.es_dueno_de_reunion_del_objeto(text) from public, anon;
grant execute on function public.es_dueno_de_reunion_del_objeto(text) to authenticated, service_role;

-- `gestionar_alta_usuario` es la función del trigger de alta sobre `auth.users`.
-- Postgres comprueba EXECUTE al crear el trigger, no al dispararlo, así que
-- no hace falta para nadie más que el dueño; como RPC no tiene uso legítimo.
revoke execute on function public.gestionar_alta_usuario() from public, anon, authenticated, service_role;
