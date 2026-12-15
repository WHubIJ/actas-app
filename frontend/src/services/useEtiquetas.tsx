import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  asignarEtiquetas,
  crearEtiqueta,
  eliminarEtiqueta,
  hayBackend,
  listarEtiquetas,
  obtenerEtiquetasPorReunion,
  renombrarEtiqueta,
} from './api';
import type { Etiqueta } from '../types';

interface ValorEtiquetas {
  /** `[]` hasta que llega la primera respuesta (o sin backend): no hay etiquetas que pintar todavía. */
  etiquetas: Etiqueta[];
  /** reunionId a ids de etiqueta. */
  asignaciones: Readonly<Record<string, ReadonlyArray<string>>>;
  /** Vuelve a pedir catálogo y asignaciones. Falla en silencio: son un adorno de las listas, no su contenido. */
  recargar: () => void;
  /** Todas lanzan `ErrorApi` si el backend las rechaza (nombre repetido, demasiado largo...). */
  crear: (nombre: string) => Promise<Etiqueta>;
  renombrar: (etiquetaId: string, nombre: string) => Promise<void>;
  eliminar: (etiquetaId: string) => Promise<void>;
  asignar: (reunionId: string, etiquetaIds: string[]) => Promise<void>;
}

const ContextoEtiquetas = createContext<ValorEtiquetas | null>(null);

function ordenar(etiquetas: Etiqueta[]): Etiqueta[] {
  return [...etiquetas].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }));
}

/**
 * Etiquetas del usuario y a qué reuniones están puestas (ADR-011). Vive por
 * encima de las pestañas y de las pantallas de grabación y detalle, porque las
 * tres las necesitan: se monta solo con sesión, así que al cerrarla se
 * desmonta y la siguiente cuenta no ve las de la anterior.
 *
 * Tras cada operación se actualiza el estado local con lo que el backend
 * acaba de confirmar, sin volver a pedir las listas.
 */
export function ProveedorEtiquetas({ children }: { children: ReactNode }) {
  const [etiquetas, setEtiquetas] = useState<Etiqueta[]>([]);
  const [asignaciones, setAsignaciones] = useState<Record<string, string[]>>({});

  const recargar = useCallback(() => {
    if (!hayBackend) return;
    Promise.all([listarEtiquetas(), obtenerEtiquetasPorReunion()])
      .then(([catalogo, porReunion]) => {
        setEtiquetas(catalogo);
        setAsignaciones(porReunion);
      })
      .catch(() => {
        // Sin etiquetas las listas se ven igual; el siguiente foco vuelve a intentarlo.
      });
  }, []);

  useEffect(recargar, [recargar]);

  const crear = useCallback(async (nombre: string) => {
    const creada = await crearEtiqueta(nombre.trim());
    setEtiquetas((previas) => ordenar([...previas, creada]));
    return creada;
  }, []);

  const renombrar = useCallback(async (etiquetaId: string, nombre: string) => {
    const actualizada = await renombrarEtiqueta(etiquetaId, nombre.trim());
    setEtiquetas((previas) => ordenar(previas.map((e) => (e.id === etiquetaId ? actualizada : e))));
  }, []);

  const eliminar = useCallback(async (etiquetaId: string) => {
    await eliminarEtiqueta(etiquetaId);
    setEtiquetas((previas) => previas.filter((e) => e.id !== etiquetaId));
    setAsignaciones((previas) =>
      Object.fromEntries(Object.entries(previas).map(([reunionId, ids]) => [reunionId, ids.filter((id) => id !== etiquetaId)])),
    );
  }, []);

  const asignar = useCallback(async (reunionId: string, etiquetaIds: string[]) => {
    await asignarEtiquetas(reunionId, etiquetaIds);
    setAsignaciones((previas) => ({ ...previas, [reunionId]: etiquetaIds }));
  }, []);

  const valor = useMemo(
    () => ({ etiquetas, asignaciones, recargar, crear, renombrar, eliminar, asignar }),
    [etiquetas, asignaciones, recargar, crear, renombrar, eliminar, asignar],
  );
  return <ContextoEtiquetas.Provider value={valor}>{children}</ContextoEtiquetas.Provider>;
}

export function useEtiquetas(): ValorEtiquetas {
  const ctx = useContext(ContextoEtiquetas);
  if (!ctx) throw new Error('useEtiquetas debe usarse dentro de <ProveedorEtiquetas>');
  return ctx;
}
