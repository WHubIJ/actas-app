# Inventario de datos personales y flujos (RGPD / LOPDGDD)

**Estado**: borrador técnico, 2026-12-07. Elaborado desde el código y la configuración del
repo; **no es asesoría jurídica**. Pensado como material de partida para que lo revise un
abogado o DPO. Lo marcado con **(verificar)** no se puede comprobar desde el código.

## 1. Roles propuestos

| Tratamiento | Responsable | Encargado |
|---|---|---|
| Contenido de las reuniones (audio, transcripción, actas, participantes) | La organización cliente | MeetingAI |
| Datos de cuenta del usuario (email, nombre, teléfono) | MeetingAI | Proveedores (ver §4) |

Consecuencia: hace falta un contrato de encargo (art. 28 RGPD) con cada cliente, y MeetingAI
necesita su propia política de privacidad para los datos de cuenta.

## 2. Datos que se tratan

| Dato | Categoría | Dónde se guarda | Origen |
|---|---|---|---|
| Email, contraseña (hash) | Identificación | Supabase Auth (`auth.users`) | Registro |
| Nombre, teléfono (opcional) | Identificación | Tabla `perfil` | Registro |
| Nombre de la organización | Ya no se recoge: V17 retira la tabla `organizacion` (ADR-012). El metadato `organizacion_nombre` del registro se ignora | n/a | n/a |
| Audio de reuniones (voz de todos los asistentes) | Datos personales; voz | Supabase Storage, bucket `meeting_audio` (clips) | Grabación en el móvil/web |
| Título, fecha, lugar de la reunión | Contexto | Tabla `reunion` | Usuario |
| Nombres de participantes | Identificación de terceros | Tabla `participante_reunion` | Usuario |
| Transcripción (por clip y combinada) | Contenido de lo hablado; puede incluir **categorías especiales** (art. 9: religión, afiliación sindical/política, salud) | Tablas `transcripcion`, `transcripcion_combinada` | Mistral |
| Resumen y versiones revisadas del acta | Ídem | Tabla `resumen` | Mistral + usuario |
| Archivos generados para el enlace de 24h (PDF/Word/MD completo) | Ídem | Tabla `enlace_compartido` (`contenido bytea`) | Backend |
| Etiquetas de hablante ("Hablante N") | No identifica por sí sola; no es biometría mientras no se use para reconocer personas | Dentro de la transcripción | Voxtral (diarización) |

## 3. Flujo del dato

1. **Grabación.** El móvil/web graba y **sube el audio directo a Supabase Storage** (sin pasar
   por el backend). Acceso restringido por RLS al propietario (V5, V12).
2. **Transcripción.** Al finalizar, el backend manda el audio a **Mistral** (`/v1/audio/transcriptions`, Voxtral), clip a clip, y guarda el texto.
3. **Combinación y resumen.** El backend manda el texto a **Mistral** (`/v1/chat/completions`, `mistral-small-latest`) para combinar clips y, a petición, resumir.
4. **Revisión.** El usuario edita el acta; se guarda una versión nueva (ADR-010).
5. **Compartir.** Descarga al dispositivo y share sheet nativo (el dato sale de la app hacia WhatsApp, Gmail, etc., decisión del usuario), o enlace público de 24h por token.
6. **Borrado.** `DELETE /api/reuniones/{id}` borra la fila y arrastra en cascada clips, participantes, transcripción y resúmenes (V13), y después el audio de Storage. Si el borrado del audio falla, solo se registra un `warn` y **el audio puede quedar huérfano** (`GestorGrabacionService:139`).

## 4. Proveedores (subencargados) y ubicación

| Proveedor | Qué recibe | Región | Observaciones |
|---|---|---|---|
| Supabase, proyecto `MeetingAI` | BD, audios, cuentas | **eu-west-1 (Irlanda)**, comprobado | Dentro del EEE. Ojo: el proyecto `CuerdaApp` es otro y no debe mezclarse |
| Mistral AI | Audio y texto de las reuniones | Empresa francesa; ubicación del procesamiento y política de retención/entrenamiento de la API **(verificar)** | Es el punto más sensible: ve el contenido completo. Confirmar DPA y que no entrena con datos de la API |
| Render (backend) | Todo el tráfico y el contenido en tránsito; logs | `render.yaml` **no fija región**; el valor por defecto de Render es Oregón (EEUU) **(verificar en el panel)** | Si es EEUU: transferencia internacional (cláusulas tipo o Data Privacy Framework). Plan gratuito |
| Vercel (frontend web) | Web estática; no almacena datos de reuniones | **(verificar)** | Recibe IP y metadatos de petición |
| Google (login con Google, opcional) | Identidad OAuth del usuario | EEUU/global | Solo si el usuario elige ese método |
| Expo / servicios de notificación | Notificación local, no push remoto (ADR-007) | n/a | Sin tratamiento de datos de reuniones |

## 5. Retención

| Dato | Retención actual | Observación |
|---|---|---|
| Audios, transcripciones, resúmenes | **Indefinida** hasta que el usuario borra la reunión | Falta política de plazo |
| Enlace compartido | Expira a las 24h, pero **la fila con `contenido` no se borra** (solo deja de servirse). **Resuelto en esta rama**: `LimpiezaEnlacesCaducadosJob` los borra cada hora | Los bytes del acta quedan en BD tras caducar |
| Cuenta | Sin borrado de cuenta en la API (solo `GET /api/cuenta`) | Falta atender "derecho de supresión" de la cuenta completa |
| Logs del backend | Los de Render | No se han revisado para ver si incluyen datos personales |

## 6. Derechos de los interesados: estado

| Derecho | Estado |
|---|---|
| Acceso / portabilidad | Parcial: se pueden descargar actas y transcripciones (PDF/Word/MD); no hay exportación global de la cuenta |
| Rectificación | Sí, el acta se puede revisar y editar (ADR-010) |
| Supresión | Reunión sí (cascada + audio); **la cuenta no** |
| Información / transparencia | **No existe aviso a los asistentes antes de grabar**, ni política de privacidad en la app |
| Oposición / limitación | Sin procedimiento definido |

## 7. Huecos detectados, por prioridad

1. **Aviso a los asistentes al grabar** (producto): confirmación visible antes de empezar.
2. **Verificar y fijar región de Render** (o migrar a una región UE) y condiciones de Mistral (DPA, retención, no entrenamiento).
3. ~~Limpiar `enlace_compartido` caducados~~ — hecho (`LimpiezaEnlacesCaducadosJob`, cada hora).
4. **Borrado de cuenta completo** (perfil, etiquetas, reuniones, audios, usuario de Auth).
5. **Política de retención** de audios y actas (plazo configurable o por defecto).
6. **Audio huérfano** si falla el borrado en Storage: reintento o tarea de limpieza.
7. **Política de privacidad, términos y contrato de encargo** (documentos, no código).
8. **EIPD (art. 35)** y registro de actividades: lo justifican la grabación de voz, la IA y las posibles categorías especiales en iglesias.
9. Revisar que los logs no incluyan texto de reuniones ni emails.
