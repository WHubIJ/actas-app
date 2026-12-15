import { useMemo } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { ChipsFiltro } from './ChipsFiltro';
import { useEtiquetas } from '../services/useEtiquetas';

const TODAS = 'todas';

interface Props {
  /** `null` = sin filtrar por etiqueta. */
  activa: string | null;
  onSeleccionar: (etiquetaId: string | null) => void;
  style?: StyleProp<ViewStyle>;
}

/** Fila de chips con las etiquetas del usuario para filtrar una lista. Sin etiquetas no se pinta. */
export function FiltroEtiquetas({ activa, onSeleccionar, style }: Props) {
  const { etiquetas } = useEtiquetas();
  const filtros = useMemo(
    () => [{ id: TODAS, etiqueta: 'Todas las etiquetas' }, ...etiquetas.map((e) => ({ id: e.id, etiqueta: e.nombre }))],
    [etiquetas],
  );
  if (etiquetas.length === 0) return null;
  return (
    <ChipsFiltro filtros={filtros} activo={activa ?? TODAS} onSeleccionar={(id) => onSeleccionar(id === TODAS ? null : id)} style={style} />
  );
}
