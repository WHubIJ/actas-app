# ADR-011: No aplicar autorización por rol ni invitación de miembros

**Sprint**: 1 (cierre)
**Estado**: Aceptado
**Propietario**: Wisdom Imade Isibor
**Fecha**: 2026-12-07

---

## Contexto

ADR-003 modeló los roles (`OWNER`/`ADMIN`/`MIEMBRO` en `membresia`, `LIDER`/`MIEMBRO` en
`miembro_equipo`) y ADR-005 dejó la identidad en Supabase Auth; ambos aplazaron la
**aplicación** de esos roles a un ADR posterior. Al estudiarlo se vio que:

- El backend solo comprueba pertenencia a la organización (`VerificarAccesoReunion`); no lee
  el `rol`.
- No existe ningún flujo para añadir miembros: el trigger de alta da a cada usuario su
  propia organización como `OWNER`. Hoy cada organización tiene un único usuario y los
  roles no tienen efecto observable.

## Decisión

**No se construye autorización por rol, ni invitación de miembros, ni gestión de equipos.**
El producto se centra en lo esencial: grabar la reunión y generar el acta. Cada usuario
trabaja en su propia organización, que sigue existiendo como aislamiento de datos (un
usuario solo ve sus reuniones), no como función visible.

- `OWNER` es de facto el único rol y no se comprueba.
- `equipo`, `miembro_equipo` y los roles `ADMIN`/`MIEMBRO`/`LIDER` quedan en el esquema
  sin uso y sin UI (ya estaban ocultos).
- Compartir un acta sigue siendo por share sheet y enlace de 24h, sin permisos por rol.

## Alternativas consideradas

- **Roles + invitación de miembros** (borrador previo de este ADR): descartada por el
  propietario; aporta complejidad sin caso de uso real para el producto actual.
- **Quitar del esquema organizaciones, membresías y equipos**: no se hace ahora. Cambiaría
  migraciones, el trigger de alta y `VerificarAccesoReunion` sin un beneficio que lo
  justifique; la organización propia por usuario ya cumple el aislamiento. Se podría
  reabrir en un ADR aparte si estorba.

## Consecuencias

- No se escribe código nuevo de autorización. El modelo multi-tenant de ADR-003 se
  conserva, pero su parte de roles y equipos queda inactiva.
- Si en el futuro hay clientes con varias personas por organización, habrá que abrir un
  ADR nuevo (invitaciones primero, permisos después).
- Actualizar `docs/01-Domain/modelo.md` (la línea "La aplicación de permisos por rol queda
  pendiente de un ADR posterior") y el `CLAUDE.md` raíz (sección "Fuera de alcance", e
  índice de ADRs) para reflejarlo.
