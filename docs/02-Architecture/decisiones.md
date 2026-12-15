# Decisiones de arquitectura

Resumen de alto nivel. Ver el detalle completo, contexto y alternativas descartadas
en `docs/ADRs/`.

## Stack (ADR-001)

Backend Java + Spring Boot, base de datos Supabase (Postgres), storage de audios
en Supabase Storage, autenticación con Supabase Auth (ADR-005: el backend valida el
JWT, no lo emite), frontend React Native (Expo),
transcripción/resumen vía Mistral (Voxtral Mini Transcribe V2 — ver ADR-006),
aviso de transcripción terminada solo en el frontend (sondeo + notificación del
navegador o local), sin push remoto por ahora — ver ADR-007.

## Arquitectura del backend (ADR-002)

**Hexagonal (Ports & Adapters) + Modular Monolito.**

El backend es un único desplegable, dividido en 4 módulos con fronteras claras,
uno por épica del Sprint 1:

```
com.actasapp.backend/
├── grabacion/       (Épica 1)
├── transcripcion/   (Épica 2)
├── resumen/         (Épica 3)
├── compartir/       (Épica 4)
└── shared/          (eventos y manejo de errores comunes)
```

Cada módulo sigue la misma estructura interna:

```
<modulo>/
├── domain/                  → lógica de negocio pura, sin dependencias externas
├── puertos/
│   ├── entrada/              → interfaces: qué puede pedir el exterior a este módulo
│   └── salida/                → interfaces: qué necesita este módulo del exterior
├── servicio/                 → implementa los puertos de entrada, orquesta el dominio
└── adaptadores/
    ├── entrada/               → Controllers REST
    └── salida/                → implementaciones concretas (JPA, Supabase, Mistral...)
```

**Comunicación entre módulos:** eventos internos de Spring
(`ApplicationEventPublisher`), no llamadas directas entre módulos. Ejemplo real
ya implementado: `grabacion` publica `ReunionFinalizadaEvent` al finalizar una
reunión; `transcripcion` lo escucha para arrancar la transcripción,
sin que `grabacion` necesite conocer la existencia de `transcripcion`.

**Estado de implementación por módulo:**

| Módulo | Estado |
|---|---|
| `grabacion` | Completo, incluidas las reuniones programadas (ADR-008) |
| `transcripcion` | Completo (Mistral, ADR-006) |
| `resumen` | Completo (Mistral, ADR-006); se persiste en Markdown y PDF/Word se generan al descargar |
| `compartir` | Completo (enlace hosted con expiración de 24h) |

El detalle por módulo está en `backend/CLAUDE.md`.

## Reunión por usuario y etiquetas (ADR-012, sustituye a ADR-003)

El modelo organización / equipo / membresía de ADR-003 se retira: nunca tuvo más de un
miembro por organización. La reunión es de un usuario (`reunion.usuario_id`) y se agrupa
con etiquetas que ese usuario crea (`etiqueta`, `reunion_etiqueta`). El producto sigue
siendo **MeetingAI**: cualquier organización con reuniones periódicas es cliente
potencial, con iglesias como vertical piloto; quien usa la app es el secretario o
secretaria. Migración en dos fases (V16 expande, V17 contrae).

## Migraciones con Flyway (ADR-004)

El esquema deja de generarse solo con `ddl-auto: update`. Se gestiona con
migraciones versionadas en `backend/src/main/resources/db/migration/`
(`V1__esquema_inicial.sql`, ...), y `ddl-auto` pasa a `validate`: Hibernate solo
verifica que las entidades JPA coinciden con lo que Flyway ya aplicó.

## Reuniones programadas y calendario (ADR-008)

Una reunión puede convocarse antes de grabarse: `Reunion.programar` con fecha no
anterior a hoy, hora y lugar opcionales; el estado (programada, grabada, en
preparación) se deriva de `programada` y `finalizada`, no se persiste. Endpoints
propios bajo `/api/reuniones/programadas`; cancelar es borrar y grabar es el
flujo normal con el mismo `reunionId`. La pestaña Reuniones del frontend tiene el
calendario mensual como vista principal, con la tabla anterior en "Lista".
