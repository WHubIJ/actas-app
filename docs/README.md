# Índice de la documentación

Índice de todo lo que hay bajo `docs/`. Los enlaces son relativos a esta carpeta.

## Fundamentos

- [Visión](00-Foundations/vision.md): qué es MeetingAI, para quién (organizaciones con reuniones periódicas, con iglesias como vertical piloto), modelo de negocio (mensualidad por organización) y naturaleza del proyecto.

## Dominio

- [Modelo de dominio](01-Domain/modelo.md): entidades de reunión, clip de audio y archivo generado, con sus campos, estados y reglas de negocio.

## Arquitectura

- [Decisiones de arquitectura](02-Architecture/decisiones.md): resumen de alto nivel del stack y de la arquitectura del backend. El detalle, el contexto y las alternativas descartadas están en los ADR.

## Roadmap

- [05-Legal/inventario-datos-personales.md](05-Legal/inventario-datos-personales.md): inventario de datos y flujos para el RGPD/LOPDGDD (borrador técnico, no asesoría jurídica).
- [03-Roadmap/](03-Roadmap/): carpeta vacía por ahora (solo contiene `.gitkeep`). Está prevista para el backlog de épicas y el estado de los sprints.

## Registros de decisiones arquitectónicas (ADR)

- [ADR-001: Elección de stack técnico](ADRs/ADR-001-stack-eleccion.md): elección inicial del stack (Spring Boot, Supabase y React Native con Expo). Su parte de autenticación y de transcripción/resumen está sustituida por ADR-005 y ADR-006.
- [ADR-002: Arquitectura hexagonal y modular monolito](ADRs/ADR-002-arquitectura-hexagonal.md): organización interna del backend en módulos con puertos y adaptadores.
- [ADR-003: Modelo multi-tenant y pivote a MeetingAI](ADRs/ADR-003-modelo-multi-tenant.md): modelo de datos organización / equipo / membresía y cambio de producto a MeetingAI.
- [ADR-004: Migraciones con Flyway](ADRs/ADR-004-migraciones-flyway.md): migraciones de esquema versionadas en lugar de depender solo de `ddl-auto`.
- [ADR-005: Autenticación vía Supabase Auth](ADRs/ADR-005-autenticacion-supabase-auth.md): autenticación con Supabase Auth, que sustituye la decisión de autenticación de ADR-001.
- [ADR-006: Mistral para transcripción y resumen](ADRs/ADR-006-mistral-transcripcion-resumen.md): proveedor Mistral para transcripción y resumen, que sustituye a Whisper/OpenAI de ADR-001.
- [ADR-007: Aviso de transcripción terminada sin push remoto](ADRs/ADR-007-notificaciones-sin-push.md): el aviso se resuelve en el frontend con sondeo y notificaciones locales o del navegador; el push remoto (FCM / Expo Push) queda pospuesto.
- [ADR-008: Reuniones programadas y vista de calendario](ADRs/ADR-008-reuniones-programadas.md): una reunión puede convocarse antes de grabarse (hora y lugar opcionales, estado derivado, endpoints propios) y la pestaña Reuniones pasa a tener el calendario como vista principal.
- [ADR-009: Build nativo de Android en local](ADRs/ADR-009-build-nativo-android.md): APK release autónomo generado con `expo prebuild` y Gradle, sin EAS, para probar la grabación con la pantalla bloqueada; `android/` no se versiona.
- [ADR-010: Revisión del acta](ADRs/ADR-010-revision-del-acta.md): corregir o dar por buena el acta guarda una versión nueva (`REVISADO`) sin sobrescribir la de la IA; el estado borrador/revisada sale de la última versión.
- [ADR-012: Etiquetas y reunión por usuario](ADRs/ADR-012-etiquetas-y-reunion-por-usuario.md): sustituye el multi-tenant de ADR-003; la reunión es de un usuario y se agrupa con etiquetas propias. Migración en dos fases (V16 expande, V17 contrae).

## Capturas

Capturas reales de la app, usadas en el [README raíz](../README.md):

- [login.jpg](screenshots/login.jpg): pantalla de login con panel ilustrativo animado.
- [mis-actas.jpg](screenshots/mis-actas.jpg): lista de actas.
- [detalle-acta.jpg](screenshots/detalle-acta.jpg): detalle de un acta.

## Notas

- Las decisiones arquitectónicas nuevas se documentan como ADR en [`ADRs/`](ADRs/), antes o junto con el cambio. Si una decisión deja desactualizado algún documento de esta carpeta, se actualiza también.
- `04-Execution/06-Sprint-Grooming-Process.md` (proceso de grooming de épicas) sigue pendiente de crear.
