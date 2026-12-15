# Modelo de dominio

Definido durante el "grooming" del Sprint 1 y actualizado con ADR-012 (reunión por usuario y etiquetas, que sustituye al multi-tenant de ADR-003),
ADR-005 (identidad en Supabase Auth), ADR-008 (reuniones programadas) y las migraciones
Flyway `V1`–`V14`
(`backend/src/main/resources/db/migration/`).

Los objetos de dominio viven en `backend/src/main/java/com/actasapp/backend/<modulo>/domain/`
(`grabacion`, `transcripcion`, `resumen`, `compartir`). Cada uno tiene su entidad JPA
aparte en `<modulo>/adaptadores/salida/jpa/`; el esquema real lo definen las migraciones,
no las entidades (`ddl-auto: validate`).

## Dueño y etiquetas (ADR-012, sustituye al multi-tenant de ADR-003)

```
auth.users (Supabase Auth) → perfil
                           → reunion (usuario_id = dueño)
                           → etiqueta → reunion_etiqueta ← reunion
```

- **Identidad (ADR-005)**: no hay tabla de usuarios propia. `usuarioId` es el
  `auth.users.id` (UUID) de Supabase Auth, tomado del claim `sub` del JWT.
- **Dueño**: toda reunión es de un usuario (`reunion.usuario_id`, obligatorio). El
  aislamiento por usuario es el control de acceso del backend; no hay organizaciones,
  equipos ni roles.
- **`perfil`**: datos propios del usuario que `auth.users` no guarda (`nombre`,
  `telefono`). Lo crea el trigger `gestionar_alta_usuario()` al registrarse (V3, V10 y,
  desde V17, solo el perfil).
- **`etiqueta`**: del usuario, con `nombre` de 1 a 40 caracteres, único por usuario sin
  distinguir mayúsculas ni espacios de borde. Sirve para agrupar y filtrar reuniones.
- **`reunion_etiqueta`**: relación N a N. Dos claves foráneas compuestas contra
  `(id, usuario_id)` impiden etiquetar con la etiqueta de otra persona. Borrar la
  reunión o la etiqueta borra la relación, nunca la otra parte.
- Las entidades JPA de `perfil` viven en `shared/identidad/`; las de etiquetas, en
  `etiquetas/adaptadores/salida/jpa/`.
- No se aplican permisos por rol ni hay invitación de miembros (ADR-011); con ADR-012 los roles
  desaparecen del modelo junto con la organización.

## Reunión (`grabacion`)

Una reunión de junta directiva, grabada o convocada para grabarse (ADR-008).

- `usuarioId` — obligatorio: el dueño (FK a `auth.users`, V16 y V17)
- `fecha` — la convocada por el usuario; grabar otro día no la cambia
- `hora`, `lugar` — opcionales (V14); solo los fija quien programa
- `titulo` — opcional, capturado a mano antes de grabar o al programar
- `participantes` — lista opcional de nombres (tabla `participante_reunion`)
- `programada` — `true` si nació convocada (`Reunion.programar`); `false` si nació para
  grabarse en el momento (V14, por defecto `false`)
- `finalizada` — marcado manualmente por el usuario; dispara la transcripción

El estado se deriva, no se guarda: `finalizada` → grabada (es un acta);
`programada && !finalizada` → programada (sale en el calendario, se puede reprogramar o
cancelar); `!programada && !finalizada` → en preparación (grabación en curso o
abandonada; no se lista). Programar o reprogramar exige una fecha no anterior a hoy;
reprogramar solo mientras esté programada.

## Clip de audio (`grabacion`)

Un fragmento de audio dentro de una reunión. Una reunión puede tener varios
(pausas, interrupciones, cortes de conexión).

- `orden` — para procesar la transcripción secuencialmente
- `urlStorage` — ruta del objeto en el bucket `meeting_audio` de Supabase Storage
  (`{reunionId}/clip-N.ext`), no una URL completa. Debe empezar por el `reunionId` de
  su propia reunión
- `duracionSegundos` — máximo 2 horas por clip
- `estadoSubida`: PENDIENTE → SUBIENDO → COMPLETADO / ERROR

Una reunión solo puede finalizarse si tiene al menos un clip en `COMPLETADO`.

## Transcripción (`transcripcion`)

Una fila por clip (tabla `transcripcion`, V6), separada de `clip_audio` porque el
estado de transcripción pertenece a este módulo.

- `clipId`, `reunionId`, `orden`
- `estado`: PENDIENTE → EN_PROCESO → COMPLETADA / FALLIDA
- `intentos` — máximo 3 (`actas-app.transcripcion.max-reintentos`); al agotarlos pasa a
  FALLIDA, antes vuelve a PENDIENTE
- `texto`

El estado de una reunión se agrega a partir de sus clips: un clip FALLIDA domina,
luego EN_PROCESO, luego PENDIENTE.

## Transcripción combinada (`transcripcion`)

Texto final de la reunión tras fundir con IA el de todos sus clips (tabla
`transcripcion_combinada`, V7). Una fila por reunión, que solo se crea cuando todos sus
clips están en COMPLETADA.

## Resumen (`resumen`)

Un resumen generado a petición del usuario (tabla `resumen`, V8). Cada generación es una
fila nueva; no se sobrescribe. Revisar el acta tampoco: guarda otra versión (V15, ADR-010).
La versión actual es la última; el acta está **revisada** si esa última es `REVISADO` y es
un **borrador** si es `IA`.

- `reunionId`
- `plantilla`: ACTA_FORMAL | RESUMEN_EJECUTIVO | LISTA_ACUERDOS (hoy el backend solo
  implementa el prompt de RESUMEN_EJECUTIVO)
- `formato`: PDF | WORD | MARKDOWN. Lo que se persiste es siempre MARKDOWN; PDF y Word
  se convierten al vuelo al descargar (`GET /api/reuniones/{id}/archivos`)
- `contenido` — bytes del documento, guardados en la propia base de datos
- `generadoEn` — en una versión revisada, el momento de la revisión
- `origen`: IA | REVISADO (V15) — quién escribió esta versión
- `revisadoPor` — id del usuario que la revisó; solo en las `REVISADO`

La transcripción solo se entregará en PDF; esa descarga está pendiente de implementar.

## Enlace compartido (`compartir`)

Enlace hosted a un contenido ya generado (tabla `enlace_compartido`, V9). Es público:
se protege con un token aleatorio y su caducidad, no con JWT.

- `token` (UUID)
- `contenido`, `nombreArchivo`, `contentType` — copia propia del contenido, sin
  referencia al resumen de origen (los módulos no dependen entre sí). Solo se admiten
  `text/markdown`, `text/plain`, PDF y Word
- `expiraEn` — 24 horas desde su creación (`actas-app.enlace-compartido.expiracion-horas`)

## Reglas de negocio clave

- Una reunión programada no puede convocarse en el pasado y solo se edita o cancela
  mientras no se haya grabado; al grabarla, su fecha pasa a ser la del día de grabación
  y, si cambia de día, pierde la hora convocada (ADR-008, revisado el 2026-11-23)
- La transcripción de una reunión solo se dispara cuando el usuario la marca como finalizada
- Los clips se transcriben secuencialmente, en el orden en que se grabaron
- Los textos de varios clips se combinan con IA (no concatenación simple), preservando continuidad
- Máximo 3 intentos de transcripción por clip antes de marcarlo como FALLIDA
- El resumen se genera solo cuando el usuario lo pide explícitamente, nunca automáticamente
- Los resúmenes generados se conservan todos, no se sobrescriben
- Revisar el acta guarda una versión nueva (`REVISADO`) sobre la actual; solo se revisa un
  resumen que ya existe y el texto no puede quedar vacío. Regenerar con IA después
  devuelve el acta a borrador sin borrar la revisada (ADR-010)
- Todo endpoint con un `reunionId` verifica que la reunión es del usuario
  autenticado
- El audio sube directo a Supabase Storage; sus políticas RLS (V12, V17) solo dejan operar al
  dueño de la reunión
