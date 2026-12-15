import type { Etiqueta } from '../types';

/** Lo máximo que acepta el backend (`Etiqueta.NOMBRE_MAXIMO`). */
export const LONGITUD_MAXIMA_ETIQUETA = 40;

/** Misma regla de duplicados que el backend: sin distinguir mayúsculas ni espacios de borde. */
function clave(nombre: string): string {
  return nombre.trim().toLowerCase();
}

/**
 * Valida un nombre antes de pedirlo al backend, para dar el mensaje al momento
 * y no esperar un 400/409. `null` si es válido. El backend sigue siendo quien decide.
 */
export function errorNombreEtiqueta(
  nombre: string,
  existentes: ReadonlyArray<Etiqueta>,
  ignorarId?: string,
): string | null {
  const limpio = nombre.trim();
  if (limpio.length === 0) return 'Escribe un nombre para la etiqueta.';
  if (limpio.length > LONGITUD_MAXIMA_ETIQUETA) return `Máximo ${LONGITUD_MAXIMA_ETIQUETA} caracteres.`;
  if (existentes.some((e) => e.id !== ignorarId && clave(e.nombre) === clave(limpio))) {
    return `Ya tienes una etiqueta llamada "${limpio}".`;
  }
  return null;
}

/** Nombres de las etiquetas de una reunión, en el orden del catálogo. Ignora ids que ya no existen (etiqueta borrada). */
export function etiquetasDe(ids: ReadonlyArray<string> | undefined, catalogo: ReadonlyArray<Etiqueta>): Etiqueta[] {
  if (!ids || ids.length === 0) return [];
  const conjunto = new Set(ids);
  return catalogo.filter((e) => conjunto.has(e.id));
}

/** Añade o quita un id de la selección, sin duplicar y conservando el orden. */
export function alternarSeleccion(seleccion: ReadonlyArray<string>, id: string): string[] {
  return seleccion.includes(id) ? seleccion.filter((s) => s !== id) : [...seleccion, id];
}
