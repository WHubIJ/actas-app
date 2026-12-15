# ADR-012: Etiquetas por usuario y reunión de un solo dueño (sustituye el multi-tenant de ADR-003)

**Sprint**: 1 (decidido antes de abrir la beta, mientras migrar datos es barato)
**Estado**: Aceptado. Backend refactorizado y migraciones V16 (expansión) y V17 (contracción) escritas; el frontend y la reverificación en vivo del aislamiento siguen pendientes
**Propietario**: Wisdom Imade Isibor
**Fecha**: 2026-12-15
**Sustituye a**: ADR-003 (modelo organización/equipo/membresía). El pivote de producto a MeetingAI de ADR-003 se mantiene

---

## Contexto

ADR-003 modeló organización → equipo → membresía con roles para cubrir juntas con
varios miembros. En la práctica nunca llegó a usarse así:

- No existe flujo de invitación, así que cada organización tiene un único miembro,
  su `OWNER`, creado por el trigger de alta (V3, V11).
- La autorización por rol nunca se aplicó (ADR-003, ADR-010).
- `equipo` y `miembro_equipo` no tienen entidad JPA ni UI; `Tareas` y `Equipos`
  están ocultas.
- El usuario real es el secretario de la junta (`PRODUCT.md`): graba, revisa y
  reparte el acta por WhatsApp, Gmail u otro canal. El resto de la junta no entra
  a la app.

Mantener organizaciones obligaba a construir invitaciones, roles y gestión de
miembros para la beta, a cambio de una necesidad que el producto no tiene hoy. Lo
que el secretario sí necesita es **agrupar sus reuniones** (por órgano, por año,
por tema).

## Decisión

- **El dueño de una reunión es un usuario** (`reunion.usuario_id`, el
  `auth.users.id` del JWT), no una organización. El aislamiento de datos pasa de
  "misma organización" a "mismo usuario".
- **Etiquetas propias del usuario**, para agrupar y filtrar reuniones:
  - `etiqueta` (`id`, `usuario_id`, `nombre`, `creada_en`). Nombre de 1 a 40
    caracteres, único por usuario sin distinguir mayúsculas ni espacios de borde.
  - `reunion_etiqueta` (`reunion_id`, `etiqueta_id`, `usuario_id`), N a N. Dos FK
    compuestas contra `(id, usuario_id)` garantizan en la base de datos que
    reunión y etiqueta son de la misma persona, con el mismo patrón que
    `(equipo_id, organizacion_id)` en V2.
  - Sin color, sin jerarquía y sin etiquetas compartidas. Se añaden cuando haya un
    caso de uso.
- **Se retiran** `organizacion`, `membresia`, `equipo` y `miembro_equipo`, la
  organización por defecto (V2), el parámetro `ORGANIZACION_POR_DEFECTO_ID` y
  `ResolverOrganizacionUsuario`. `perfil` se queda.
- **Monetización**: la mensualidad pasa de "por organización" a "por usuario"
  (el secretario). `organizacion.plan` desaparece; un campo de plan, si hace falta,
  vivirá en `perfil` y se decide con su ADR de precios.

## Migración en dos fases (expandir y contraer)

Quitar `organizacion_id`, cambiar el trigger de alta y reescribir las políticas
RLS cambia a la vez lo que lee el código Java. Se hace en dos pasos para poder
desplegar cada uno sin romper producción:

1. **V16 (escrita, solo añade).** `reunion.usuario_id` con backfill desde el
   `OWNER` de cada organización; tablas `etiqueta` y `reunion_etiqueta` con RLS
   activado y sin políticas (solo las toca el backend); cada equipo que tenía
   reuniones pasa a ser una etiqueta de su dueño. Un trigger puente
   (`reunion_asignar_usuario`) rellena `usuario_id` en los inserts del backend
   actual, que aún no lo envía.
2. **V17 (escrita, va en el mismo despliegue que el refactor del backend).** Aborta si queda alguna reunión sin `usuario_id` (no decide por ti qué datos se tiran). Elimina el trigger
   puente, `organizacion_id`, equipos y organizaciones; pone `usuario_id NOT NULL`;
   `gestionar_alta_usuario()` deja de crear organización; `es_miembro_de_reunion_del_objeto`
   (V12) pasa a comprobar `r.usuario_id = auth.uid()`.

El orden importa por seguridad: el trigger de alta y la política de Storage no se
tocan hasta que el backend deje de usar el fallback de organización. Si el alta
dejara de crear organización con el código actual, los usuarios nuevos caerían en la
organización compartida por defecto, que es el IDOR que cerró V11.

## Alternativas consideradas

- **Mantener organizaciones y añadir etiquetas encima**: descartado. Obliga a
  construir invitaciones y roles sin demanda, y las etiquetas pasarían a ser un
  atributo de la organización en vez de algo personal.
- **Etiquetas como campo de texto libre en `reunion`**: descartado. No se pueden
  renombrar ni garantizar nombres únicos, y filtrar por ellas es frágil.
- **Reunión de organización con etiquetas por usuario** (modelo mixto): descartado
  por complejidad doble sin un caso que lo pida.
- **Borrar organización y equipos ya en V16**: descartado por la razón de la
  sección anterior (despliegue atómico del esquema y del código).

## Consecuencias

- Beta más corta: desaparecen invitaciones y roles de la lista de bloqueantes.
- **Pierde la opción de compartir reuniones dentro de la app.** Si más adelante dos
  personas deben ver las mismas reuniones, hay que diseñarlo de nuevo (por ejemplo,
  compartir una reunión concreta con otro usuario). `usuario_id` como dueño no lo
  cierra.
- **Seguridad**: hay que rehacer y reverificar con dos usuarios reales lo que
  protegía ADR-003 y las notas de `backend/CLAUDE.md`: `VerificarAccesoReunion`
  (dueño en vez de organización, y el filtro de `GET /api/reuniones`), la política
  RLS del bucket `meeting_audio`, y los tests de IDOR de los controllers. La ruta
  del audio sigue siendo `{reunionId}/...`, así que no cambia.
- **Reuniones sin dueño**: las que pertenecen a la organización por defecto (V2)
  no tienen `OWNER` y quedan con `usuario_id` nulo, es decir, inaccesibles para
  todos. Antes de V17 hay que revisar cuántas hay en producción
  (`select count(*) from reunion where usuario_id is null`) y decidir si se asignan
  a una persona o se borran.
- **Borrar cuenta** borra sus reuniones y etiquetas (`on delete cascade`), lo que
  facilita cumplir el borrado de datos. El audio en Storage no se arrastra con la
  cascada y se limpia aparte.
- `CLAUDE.md`, `docs/01-Domain/modelo.md`, `docs/02-Architecture/decisiones.md`,
  `PRODUCT.md`, `backend/CLAUDE.md` y el frontend (registro, cuenta, sidebar)
  quedan desactualizados respecto a "organización". Se actualizan junto con el
  refactor del backend, no antes.
- El registro deja de pedir el nombre de la organización.
