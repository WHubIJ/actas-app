# ADR-010: Revisión y edición del acta generada

**Sprint**: 1 (Épica 3, resumen) — ampliación del dominio de `resumen`
**Estado**: Aceptado
**Propietario**: Wisdom Imade Isibor
**Fecha**: 2026-11-29 (aceptado por el usuario el mismo día)

---

## Contexto

El resumen generado por la IA se presenta como "Borrador generado · revísalo"
(`DocumentoActa`, `AccionesIA`), pero la app no ofrece ningún paso posterior:
no se puede corregir el texto ni darlo por bueno. El usuario lo detectó al
probar la app el 2026-11-29 ("pone revisar y que es solo un borrador, pero
nunca llega al siguiente paso"). La auditoría de producto del 2026-11-23 lo
señala como bloqueante: un acta oficial se revisa antes de circular, y ese
flujo es el producto; la transcripción es lo que cualquiera ofrece.

Al revisar el código aparece un segundo hueco que lo agrava: **el resumen ya
generado no se vuelve a mostrar**. `obtenerActaDetalle` deja `resumen: null`
a propósito y el backend no tiene ningún `GET` para leerlo; al salir del
detalle y volver, el acta aparece "sin resumen" aunque exista, y solo se
recupera regenerándolo (otra llamada a Mistral y otra fila). Revisar exige
poder volver al texto.

Restricciones que ya existen y se mantienen:

- **Los resúmenes no se sobrescriben** (regla de negocio, `V8__resumen.sql`,
  `Resumen` inmutable): cada generación es una fila nueva.
- El resumen se persiste siempre en Markdown; PDF y Word se derivan al
  descargar (`obtenerUltimoComoArchivo`), así que **lo que se exporta y se
  comparte es siempre la última versión en Markdown**.
- La autorización por rol sigue fuera del Sprint 1: cualquier miembro con
  acceso a la reunión puede hacer lo mismo que hoy.

## Decisión

### Dominio (`resumen`)

- Revisar **no modifica** un resumen: guarda una **versión nueva** de él. Se
  conserva la regla de no sobrescribir y queda el historial (lo que dijo la
  IA y lo que aprobó la persona).
- `Resumen` gana `origen` (`OrigenResumen`: `IA` | `REVISADO`) y
  `revisadoPor` (id del usuario, solo en las `REVISADO`). Dos formas de
  nacer, explícitas:
  - la de siempre, al generar con IA: `origen = IA`, sin `revisadoPor`;
  - `Resumen.revisar(anterior, contenido, usuarioId)`: copia `reunionId` y
    `plantilla` de la versión anterior, `origen = REVISADO`. Regla: el
    contenido no puede estar vacío ni pasar de un tope (100 000 caracteres),
    y solo se revisa algo que ya existe.
- **El estado del acta se deriva**, como el de las programadas en ADR-008: si
  la última versión es `REVISADO`, el acta está revisada; si es `IA`, es un
  borrador. Sin columna de estado aparte que pueda desincronizarse.
- "Dar por revisada sin cambios" es una revisión con el mismo contenido: deja
  constancia de quién la revisó y cuándo.
- Regenerar con IA después de revisar crea una versión `IA` nueva y el acta
  vuelve a borrador. La versión revisada no se pierde, pero deja de ser la
  actual; la UI avisa antes de regenerar.

### API

- `GET /api/resumen/{reunionId}` — última versión: `resumenId`, `contenido`,
  `plantilla`, `origen`, `generadoEn`. Si no hay ninguna, `204` sin cuerpo:
  "aún sin resumen" es un estado normal, no un error, y así no hace falta un
  código nuevo en `GlobalExceptionHandler`.
- `POST /api/resumen/{reunionId}/revision` — body `{ contenido }`. Crea la
  versión `REVISADO` y la devuelve con la misma forma. Sin resumen previo,
  `409` → `ESTADO_INVALIDO`. El autor sale del JWT, nunca del body.
- Ambos pasan por `VerificarAccesoReunion`, como `POST /api/resumen`.
- Descargar y compartir no cambian: ya sirven la última versión, que tras
  revisar es la revisada.

### Persistencia

Migración `V15` aditiva sobre `resumen`: `origen text not null default 'IA'`
(las filas existentes quedan como generadas por IA, que es lo que son) y
`revisado_por uuid null`, sin clave foránea a `auth.users` (mismo criterio
que el resto de referencias a usuarios de Supabase).

### Frontend

- `obtenerActaDetalle` carga también la última versión del resumen, de modo
  que el acta reabierta muestra lo que ya existe.
- La etiqueta deja de ser fija: "Borrador generado · revísalo" con `origen
  IA` y "Revisada" (con la fecha) con `origen REVISADO`.
- Botón **Revisar** en el documento del acta: abre la edición **por
  secciones** (título y puntos de cada una, un punto por línea), para que
  quien escribe no vea sintaxis Markdown. Al guardar, las secciones se
  vuelven a componer en Markdown (`## título` y `- punto`) con una función
  pura que hace el camino inverso de `parsearResumenMarkdown`, con tests de
  ida y vuelta. Acciones: **Guardar revisión**, **Dar por revisada** (sin
  cambios) y **Cancelar** (`EditorActa`); sin cambios solo se ofrece "Dar por
  revisada", que envía el Markdown actual tal cual para no perder su formato.
- Sin backend (`hayBackend` falso), la revisión se simula solo en memoria,
  como ya hace la generación con `RESUMEN_GENERADO`.

## Alternativas consideradas

- **Sobrescribir el resumen al editar.** Más simple, pero rompe una regla de
  negocio explícita y borra lo que generó la IA, que es la referencia para
  saber qué cambió la persona.
- **Columna `estado` (BORRADOR/REVISADA/APROBADA) en el resumen o la
  reunión.** Duplica lo que ya dice el origen de la última versión y obliga
  a mantener ambos sincronizados al regenerar.
- **Editar el Markdown en bruto en un solo cuadro de texto.** Sin pérdida de
  formato y con menos código, pero muestra `##` y `-` a un público que no
  escribe Markdown. Se descarta para el usuario principal (el secretario de
  junta, ver `PRODUCT.md`). Contrapartida asumida: al recomponer se pierden
  las negritas o cursivas que hubiera puesto la IA dentro de un punto, y un
  párrafo vuelve como punto.
- **Flujo completo de aprobación y firma por los miembros** (lo que dibuja el
  kit v2). Depende de roles y membresías aplicados en el backend, fuera del
  Sprint 1. Esta decisión es su primer paso: `revisadoPor` y las versiones ya
  dejan sitio para "aprobada por".

## Consecuencias

- Se cierra el hueco visible ("revísalo" sin paso siguiente) y el de reabrir
  un acta sin ver su resumen.
- La tabla `resumen` crece una fila por revisión; es texto corto y el
  volumen esperado (unas pocas revisiones por reunión) no lo hace relevante.
- Lo exportado y compartido pasa a ser la versión revisada sin tocar
  `ArchivosController` ni `compartir`.
- Queda pendiente, fuera de esta decisión: ver y restaurar versiones
  anteriores, comparar con la versión de la IA y la aprobación por miembros.
- `docs/01-Domain/modelo.md`, `backend/CLAUDE.md` (API existente),
  `frontend/src/types/index.ts` y la tabla de ADRs del `CLAUDE.md` raíz se
  actualizan en el mismo cambio que lo implemente.
