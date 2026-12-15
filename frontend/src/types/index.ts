// Tipos reflejando el modelo de datos del backend (ver backend/.../model/).

export type EstadoSubida = 'PENDIENTE' | 'SUBIENDO' | 'COMPLETADO' | 'ERROR';
export type EstadoTranscripcion = 'PENDIENTE' | 'EN_PROCESO' | 'COMPLETADA' | 'FALLIDA';
export type FormatoArchivo = 'PDF' | 'WORD' | 'MARKDOWN';
export type PlantillaResumen = 'ACTA_FORMAL' | 'RESUMEN_EJECUTIVO' | 'LISTA_ACUERDOS';

export interface Reunion {
  id: string;
  usuarioId: string;
  fecha: string;
  finalizada: boolean;
  /** Opcionales: capturados a mano en NuevaGrabacionScreen antes de grabar. */
  titulo?: string;
  participantes?: string[];
}

/** Etiqueta propia del usuario para agrupar sus reuniones (ADR-012). */
export interface Etiqueta {
  id: string;
  nombre: string;
}

/**
 * Reunión convocada y todavía sin grabar (ADR-008). Llega de
 * `GET /api/reuniones/programadas`; cuando se graba y finaliza pasa a ser
 * un `ActaResumen` como cualquier otra y desaparece de esta lista.
 */
export interface ReunionProgramada {
  id: string;
  titulo: string;
  /** ISO `yyyy-MM-dd`: la fecha convocada, no la de grabación. */
  fechaIso: string;
  /** `"HH:mm"` o `null` si no se fijó. */
  hora: string | null;
  lugar: string | null;
  participantes: string[];
}

export interface ClipAudio {
  id: string;
  reunionId: string;
  orden: number;
  urlStorage: string;
  duracionSegundos: number;
  estadoSubida: EstadoSubida;
  estadoTranscripcion: EstadoTranscripcion;
}

/**
 * Proyección para la lista de "Mis actas".
 *
 * OJO: `titulo`, `participantes` y `duracionMinutos` NO existen todavía en el
 * backend — `Reunion` solo expone `usuarioId`, `fecha` y
 * `finalizada`. El diseño
 * los da por hechos, así que o se añaden al dominio de `grabacion` o la lista
 * tendrá que derivarlos (título a partir del resumen, participantes de la
 * transcripción). Decisión pendiente antes de conectar la API.
 */
export interface ActaResumen {
  id: string;
  titulo: string;
  /** Ya formateada para mostrar ("12 septiembre 2026"). */
  fecha: string;
  /**
   * La misma fecha en ISO (`yyyy-MM-dd`), tal cual llega del backend. Hace
   * falta para filtrar "Esta semana" y agrupar por mes sin parsear `fecha`.
   * Opcional para no obligar a rellenarla en fixtures que no filtran por fecha.
   */
  fechaIso?: string;
  duracionMinutos: number;
  participantes: string[];
  estadoTranscripcion: EstadoTranscripcion;
  /** Ids de las etiquetas puestas por el usuario. No llega con la lista: se cruza con `GET /api/etiquetas/por-reunion`. */
  etiquetaIds?: string[];
}

/** Una intervención dentro de la transcripción. */
export interface IntervencionTranscripcion {
  id: string;
  interviniente: string;
  /** Marca de tiempo desde el inicio, ya formateada ("04:12"). */
  marca: string;
  texto: string;
}

/** Quién escribió una versión del resumen: espejo de `OrigenResumen` del backend (ADR-010). */
export type OrigenResumen = 'IA' | 'REVISADO';

/** Bloque del resumen generado: un encabezado y sus puntos. */
export interface SeccionResumen {
  id: string;
  titulo: string;
  puntos: string[];
}

/**
 * Detalle completo de un acta.
 *
 * `resumen` es `null` mientras no exista: por regla de negocio el resumen
 * NO se genera automáticamente al terminar la transcripción, solo cuando el
 * usuario lo pide (ver docs/01-Domain/modelo.md). La pantalla de detalle
 * depende de esa distinción, no es un estado de carga.
 */
export interface ActaDetalle extends ActaResumen {
  intervenciones: IntervencionTranscripcion[];
  /**
   * Texto combinado de la transcripción, tal cual lo da el backend
   * (`GET /api/transcripcion/{id}`): un único bloque, sin desglose por
   * interviniente. `intervenciones` sigue existiendo para los mocks, que sí
   * simulan ese desglose; con backend real queda vacío y la pantalla cae a
   * este campo. `null` mientras no haya transcripción combinada todavía.
   */
  textoTranscripcion: string | null;
  resumen: SeccionResumen[] | null;
  /**
   * El Markdown de la versión actual tal cual, para "dar por revisada" sin
   * recomponerlo (recomponer pierde el formato en línea). `null` sin resumen
   * o en los mocks.
   */
  resumenMarkdown: string | null;
  plantillaResumen: PlantillaResumen | null;
  /**
   * Cuándo se revisó la versión actual del resumen (ISO), o `null` si es el
   * borrador de la IA (o no hay resumen). El estado se deriva de la última
   * versión, como en el backend (ADR-010): no hay un campo de estado aparte.
   */
  resumenRevisadoEn: string | null;
}
