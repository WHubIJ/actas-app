import { supabase } from './supabaseClient';
import { formatearFecha } from '../utils/formato';
import { parsearResumenMarkdown } from '../utils/markdownActa';
import type {
  ActaDetalle,
  ActaResumen,
  EstadoTranscripcion,
  Etiqueta,
  FormatoArchivo,
  OrigenResumen,
  PlantillaResumen,
  ReunionProgramada,
} from '../types';

/**
 * Base de la API del backend (Spring Boot). Sin barra final.
 *
 * Mientras no esté definida, la app funciona con los mocks de `src/mocks/` y
 * las operaciones que exigen backend fallan con un error explícito en vez de
 * simular un éxito.
 */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/+$/, '');

/**
 * `true` cuando hay un backend al que llamar. No es un flag de feature: es la
 * diferencia entre poder pedir un archivo generado y no poder.
 */
export const hayBackend = API_URL.length > 0;

/** Los mismos códigos que emite `GlobalExceptionHandler` en el backend, más los del propio cliente. */
export type CodigoErrorApi =
  | 'BACKEND_NO_CONFIGURADO'
  | 'ERROR_RED'
  | 'TIEMPO_AGOTADO'
  | 'NO_AUTENTICADO'
  | 'SOLICITUD_INVALIDA'
  | 'ESTADO_INVALIDO'
  | 'ERROR_INTERNO';

/**
 * Backend en Render (plan gratuito): si no recibió tráfico se duerme, y la
 * petición que lo despierta puede no responder en bastante tiempo (hemos
 * visto >45s) — sin límite, un fetch así deja la pantalla de carga girando
 * para siempre en vez de ofrecer reintentar.
 */
const TIEMPO_ESPERA_MS = 20_000;

/** Error con código para que la UI elija el mensaje, no lo improvise (mismo patrón que ErrorCompartir). */
export class ErrorApi extends Error {
  constructor(
    readonly codigo: CodigoErrorApi,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = 'ErrorApi';
  }
}

interface CuerpoErrorBackend {
  error?: string;
  mensaje?: string;
}

/**
 * Llama al backend y traduce la respuesta: éxito tipado o `ErrorApi` con el
 * código que ya manda `GlobalExceptionHandler` en el cuerpo del error.
 *
 * Adjunta el token de la sesión de Supabase (ADR-005): el backend ya exige
 * autenticación en toda la API. Sin sesión, la petición sigue saliendo sin
 * cabecera y el backend responde `NO_AUTENTICADO` con el mismo formato que
 * cualquier otro error — no hace falta comprobarlo aquí a mano.
 */
async function peticion<T>(ruta: string, opciones: RequestInit = {}): Promise<T> {
  if (!hayBackend) {
    throw new ErrorApi('BACKEND_NO_CONFIGURADO', 'No hay backend configurado (falta EXPO_PUBLIC_API_URL).');
  }

  const cabeceras = new Headers(opciones.headers);
  const sesion = supabase ? (await supabase.auth.getSession()).data.session : null;
  if (sesion?.access_token) {
    cabeceras.set('Authorization', `Bearer ${sesion.access_token}`);
  }

  let respuesta: Response;
  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), TIEMPO_ESPERA_MS);
  try {
    respuesta = await fetch(`${API_URL}${ruta}`, { ...opciones, headers: cabeceras, signal: controlador.signal });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ErrorApi(
        'TIEMPO_AGOTADO',
        'El servidor está tardando en responder (puede estar arrancando tras un rato inactivo). Inténtalo de nuevo en unos segundos.',
      );
    }
    throw new ErrorApi('ERROR_RED', 'No se pudo contactar con el servidor. Revisa la conexión.');
  } finally {
    clearTimeout(temporizador);
  }

  // Algunos endpoints (finalizar, eliminar) responden sin cuerpo.
  const texto = await respuesta.text();
  let cuerpo: unknown;
  try {
    cuerpo = texto ? JSON.parse(texto) : undefined;
  } catch {
    cuerpo = undefined;
  }

  if (!respuesta.ok) {
    const { error, mensaje } = (cuerpo as CuerpoErrorBackend | undefined) ?? {};
    throw new ErrorApi((error as CodigoErrorApi) ?? 'ERROR_INTERNO', mensaje ?? 'Error inesperado del servidor.');
  }

  return cuerpo as T;
}

/**
 * Crea una reunión. Corresponde a `POST /api/reuniones` (ver GrabacionController).
 * `titulo` y `participantes` son opcionales: se capturan en NuevaGrabacionScreen
 * antes de empezar a grabar.
 */
export async function crearReunion(titulo?: string, participantes?: string[]): Promise<string> {
  const { reunionId } = await peticion<{ reunionId: string }>('/api/reuniones', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ titulo, participantes }),
  });
  return reunionId;
}

/**
 * Registra en el backend la referencia a un clip ya subido a Supabase Storage.
 * Corresponde a `POST /api/reuniones/{id}/clips`.
 */
export async function registrarClip(
  reunionId: string,
  orden: number,
  urlStorage: string,
  duracionSegundos: number,
): Promise<string> {
  const { clipId } = await peticion<{ clipId: string }>(`/api/reuniones/${reunionId}/clips`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orden, urlStorage, duracionSegundos }),
  });
  return clipId;
}

/** Marca la reunión como finalizada. Corresponde a `POST /api/reuniones/{id}/finalizar`. */
export async function finalizarReunion(reunionId: string, fechaIso: string): Promise<void> {
  // El día del dispositivo, no el del servidor (UTC): una reunión programada pasa a tener esta fecha (ADR-008).
  await peticion<void>(`/api/reuniones/${reunionId}/finalizar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fecha: fechaIso }),
  });
}

/**
 * Elimina la reunión con su audio, transcripción y resumen. Corresponde a
 * `DELETE /api/reuniones/{id}` (204 sin cuerpo; `ESTADO_INVALIDO` si se está
 * transcribiendo).
 */
export async function eliminarReunion(reunionId: string): Promise<void> {
  await peticion<void>(`/api/reuniones/${reunionId}`, { method: 'DELETE' });
}

interface ReunionResumenBackend {
  id: string;
  /** ISO `yyyy-MM-dd`, tal cual lo serializa Jackson para un `LocalDate`. */
  fecha: string;
  /** `"HH:mm:ss"` (Jackson para un `LocalTime`) o `null`. Solo tiene sentido en las programadas. */
  hora: string | null;
  lugar: string | null;
  finalizada: boolean;
  programada: boolean;
  duracionMinutos: number;
  titulo: string;
  participantes: string[];
}

/** Lo que el usuario fija al programar o reprogramar (ADR-008). `titulo` vacío deja el placeholder del backend. */
export interface DatosReunionProgramada {
  fechaIso: string;
  /** `"HH:mm"` o `null`. */
  hora: string | null;
  lugar: string | null;
  titulo: string | null;
  participantes: string[];
}

/** Jackson escribe `LocalTime` con segundos ("19:30:00"); la UI solo enseña y edita "19:30". */
function horaCorta(hora: string | null): string | null {
  return hora ? hora.slice(0, 5) : null;
}

function aProgramada(r: ReunionResumenBackend): ReunionProgramada {
  return { id: r.id, titulo: r.titulo, fechaIso: r.fecha, hora: horaCorta(r.hora), lugar: r.lugar, participantes: r.participantes };
}

/** Corresponde a `GET /api/reuniones/programadas`: las convocadas y aún sin grabar, de la más próxima a la más lejana. */
export async function obtenerReunionesProgramadas(): Promise<ReunionProgramada[]> {
  const reuniones = await peticion<ReunionResumenBackend[]>('/api/reuniones/programadas');
  return reuniones.map(aProgramada);
}

function cuerpoProgramada(datos: DatosReunionProgramada): RequestInit {
  return {
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fecha: datos.fechaIso,
      hora: datos.hora,
      lugar: datos.lugar,
      titulo: datos.titulo,
      participantes: datos.participantes,
    }),
  };
}

/** Corresponde a `POST /api/reuniones/programadas`. Devuelve el id de la reunión convocada. */
export async function programarReunion(datos: DatosReunionProgramada): Promise<string> {
  const { reunionId } = await peticion<{ reunionId: string }>('/api/reuniones/programadas', {
    method: 'POST',
    ...cuerpoProgramada(datos),
  });
  return reunionId;
}

/** Corresponde a `PUT /api/reuniones/programadas/{id}` (204; `ESTADO_INVALIDO` si ya se grabó). */
export async function reprogramarReunion(reunionId: string, datos: DatosReunionProgramada): Promise<void> {
  await peticion<void>(`/api/reuniones/programadas/${reunionId}`, { method: 'PUT', ...cuerpoProgramada(datos) });
}

/** Corresponde a `GET /api/reuniones` (solo reuniones finalizadas, ver GrabacionController). */
async function obtenerReunionesFinalizadas(): Promise<ReunionResumenBackend[]> {
  return peticion<ReunionResumenBackend[]>('/api/reuniones');
}

/**
 * Corresponde a `GET /api/transcripcion/estados`. En lote: una sola petición
 * para toda la lista, no una por tarjeta. También la usa el seguimiento de
 * transcripciones en curso (`src/notificaciones/`) en cada sondeo.
 */
export async function obtenerEstadosTranscripcion(
  reunionIds: string[],
): Promise<Record<string, EstadoTranscripcion>> {
  if (reunionIds.length === 0) return {};
  const query = reunionIds.map(encodeURIComponent).join(',');
  return peticion<Record<string, EstadoTranscripcion>>(`/api/transcripcion/estados?reunionIds=${query}`);
}

/**
 * Proyección para "Mis actas": combina `GET /api/reuniones` con el estado de
 * transcripción, que vive en otro módulo y por tanto es una llamada aparte
 * (ver TranscripcionController — `grabacion` no puede depender de `transcripcion`).
 * Si una reunión todavía no tiene registro de transcripción, se asume `PENDIENTE`
 * (el caso normal justo tras finalizar, antes de que el listener la procese).
 */
export async function obtenerActas(): Promise<ActaResumen[]> {
  const reuniones = await obtenerReunionesFinalizadas();
  const estados = await obtenerEstadosTranscripcion(reuniones.map((r) => r.id));
  return reuniones.map((r) => ({
    id: r.id,
    titulo: r.titulo,
    fecha: formatearFecha(r.fecha),
    fechaIso: r.fecha,
    duracionMinutos: r.duracionMinutos,
    participantes: r.participantes,
    estadoTranscripcion: estados[r.id] ?? 'PENDIENTE',
  }));
}

/** Corresponde a `GET /api/reuniones/{id}`. */
async function obtenerReunionPorId(reunionId: string): Promise<ReunionResumenBackend> {
  return peticion<ReunionResumenBackend>(`/api/reuniones/${reunionId}`);
}

interface TranscripcionDetalleBackend {
  estado: EstadoTranscripcion;
  /** `null` si todavía no hay transcripción combinada para esta reunión. */
  texto: string | null;
}

/**
 * Corresponde a `GET /api/transcripcion/{reunionId}`: estado agregado y el
 * texto combinado (un único bloque, sin desglose por interviniente — ver
 * `ActaDetalle.textoTranscripcion`), para `DetalleActaScreen`.
 */
async function obtenerTranscripcionDetalle(reunionId: string): Promise<TranscripcionDetalleBackend> {
  return peticion<TranscripcionDetalleBackend>(`/api/transcripcion/${reunionId}`);
}

/** Una versión del resumen tal cual la devuelve el backend (`ResumenResponse`). */
export interface VersionResumen {
  resumenId: string;
  /** Markdown. */
  contenido: string;
  plantilla: PlantillaResumen;
  origen: OrigenResumen;
  /** ISO; en una versión revisada, el momento de la revisión. */
  generadoEn: string;
}

/**
 * Corresponde a `GET /api/resumen/{reunionId}`: la versión actual del
 * resumen, o `null` si aún no se ha generado (el backend responde 204).
 */
export async function obtenerResumenActual(reunionId: string): Promise<VersionResumen | null> {
  return (await peticion<VersionResumen | undefined>(`/api/resumen/${reunionId}`)) ?? null;
}

/**
 * Corresponde a `POST /api/resumen/{reunionId}/revision` (ADR-010): guarda el
 * acta revisada como versión nueva; la de la IA se conserva. Sin resumen
 * previo responde `ESTADO_INVALIDO`.
 */
export async function revisarResumen(reunionId: string, contenido: string): Promise<VersionResumen> {
  return peticion<VersionResumen>(`/api/resumen/${reunionId}/revision`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contenido }),
  });
}

/**
 * Proyección para el detalle de una acta: reunión, transcripción y la
 * versión actual del resumen si ya existe. Nunca genera un resumen: por
 * regla de negocio solo se crea cuando el usuario lo pide (`generarResumen`).
 */
export async function obtenerActaDetalle(reunionId: string): Promise<ActaDetalle> {
  const [reunion, transcripcion, resumen] = await Promise.all([
    obtenerReunionPorId(reunionId),
    obtenerTranscripcionDetalle(reunionId),
    obtenerResumenActual(reunionId),
  ]);
  return {
    id: reunion.id,
    titulo: reunion.titulo,
    fecha: formatearFecha(reunion.fecha),
    fechaIso: reunion.fecha,
    duracionMinutos: reunion.duracionMinutos,
    participantes: reunion.participantes,
    estadoTranscripcion: transcripcion.estado,
    intervenciones: [],
    textoTranscripcion: transcripcion.texto,
    resumen: resumen ? parsearResumenMarkdown(resumen.contenido) : null,
    resumenMarkdown: resumen?.contenido ?? null,
    plantillaResumen: resumen?.plantilla ?? null,
    resumenRevisadoEn: resumen?.origen === 'REVISADO' ? resumen.generadoEn : null,
  };
}

/**
 * Corresponde a `POST /api/resumen`. `transcripcion` viaja en el body porque
 * `resumen` no puede depender de `transcripcion` en el backend (los módulos
 * no se llaman entre sí) — el frontend ya la tiene (`obtenerActaDetalle`) y
 * la reenvía tal cual.
 *
 * `contenido` llega como texto en el formato pedido.
 */
export async function generarResumen(
  reunionId: string,
  transcripcion: string,
  plantilla: PlantillaResumen,
  formato: FormatoArchivo,
): Promise<VersionResumen> {
  return peticion<VersionResumen>('/api/resumen', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reunionId, transcripcion, plantilla, formato }),
  });
}

/**
 * Corresponde a `GET /api/reuniones/{id}/archivos`: descarga el archivo de un
 * resumen ya generado (`ArchivosController`, en `shared/` porque necesita leer
 * de `resumen` para servirlo — ver `backend/CLAUDE.md`). Si aún no hay
 * resumen o transcripción responde `ESTADO_INVALIDO` (409); `SOLICITUD_INVALIDA`
 * (400) queda para parámetros inválidos, p. ej. la transcripción en un formato
 * que no sea PDF.
 *
 * No usa `peticion()`: esa función espera JSON y aquí la respuesta son los
 * bytes del archivo. Quien llama (`compartirService.ts`) hace su propio
 * `fetch` con la URL y las cabeceras por separado (para poder comprobar el
 * status antes de escribir nada a disco), en vez de una `Response` ya resuelta.
 */
export async function urlArchivo(
  reunionId: string,
  contenido: 'resumen' | 'transcripcion',
  formato: FormatoArchivo,
): Promise<{ url: string; cabeceras: Record<string, string> }> {
  if (!hayBackend) {
    throw new ErrorApi('BACKEND_NO_CONFIGURADO', 'No hay backend configurado (falta EXPO_PUBLIC_API_URL).');
  }
  const sesion = supabase ? (await supabase.auth.getSession()).data.session : null;
  const cabeceras: Record<string, string> = {};
  if (sesion?.access_token) {
    cabeceras.Authorization = `Bearer ${sesion.access_token}`;
  }
  return {
    url: `${API_URL}/api/reuniones/${reunionId}/archivos?contenido=${contenido}&formato=${formato}`,
    cabeceras,
  };
}

/**
 * Corresponde a `POST /api/reuniones/{id}/archivos/enlace`: el backend guarda
 * el archivo ya generado bajo un token y lo sirve sin sesión en
 * `GET /api/compartir/{token}` durante 24 h (ver `expiraEn`).
 */
export async function crearEnlaceCompartir(
  reunionId: string,
  contenido: 'resumen' | 'transcripcion',
  formato: FormatoArchivo,
): Promise<{ token: string; expiraEn: string }> {
  return peticion<{ token: string; expiraEn: string }>(
    `/api/reuniones/${reunionId}/archivos/enlace?contenido=${contenido}&formato=${formato}`,
    { method: 'POST' },
  );
}

/** URL pública (sin sesión) con la que quien recibe el enlace descarga el archivo. */
export function urlEnlaceCompartido(token: string): string {
  return `${API_URL}/api/compartir/${encodeURIComponent(token)}`;
}

/** Perfil del usuario autenticado. `nombre` puede ser `null`: es opcional en el registro. */
export interface Cuenta {
  nombre: string | null;
  email: string | null;
}

/** Corresponde a `GET /api/cuenta` (ver CuentaController). */
export async function obtenerCuenta(): Promise<Cuenta> {
  return peticion<Cuenta>('/api/cuenta');
}

/** Corresponde a `GET /api/etiquetas`: las etiquetas del usuario, por orden alfabético. */
export async function listarEtiquetas(): Promise<Etiqueta[]> {
  return peticion<Etiqueta[]>('/api/etiquetas');
}

/** `POST /api/etiquetas`. Nombre vacío o de más de 40 caracteres: `SOLICITUD_INVALIDA`; repetido: `ESTADO_INVALIDO`. */
export async function crearEtiqueta(nombre: string): Promise<Etiqueta> {
  return peticion<Etiqueta>('/api/etiquetas', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nombre }),
  });
}

/** `PUT /api/etiquetas/{id}`, con las mismas reglas que al crear. */
export async function renombrarEtiqueta(etiquetaId: string, nombre: string): Promise<Etiqueta> {
  return peticion<Etiqueta>(`/api/etiquetas/${etiquetaId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nombre }),
  });
}

/** `DELETE /api/etiquetas/{id}` (204): la quita de todas las reuniones, que no se tocan. */
export async function eliminarEtiqueta(etiquetaId: string): Promise<void> {
  await peticion<void>(`/api/etiquetas/${etiquetaId}`, { method: 'DELETE' });
}

/** `GET /api/etiquetas/por-reunion`: todas las asignaciones del usuario en una sola respuesta (reunionId a ids de etiqueta). */
export async function obtenerEtiquetasPorReunion(): Promise<Record<string, string[]>> {
  return peticion<Record<string, string[]>>('/api/etiquetas/por-reunion');
}

/** `PUT /api/reuniones/{id}/etiquetas` (204): sustituye las etiquetas de la reunión; lista vacía las quita todas. */
export async function asignarEtiquetas(reunionId: string, etiquetaIds: string[]): Promise<void> {
  await peticion<void>(`/api/reuniones/${reunionId}/etiquetas`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ etiquetaIds }),
  });
}
