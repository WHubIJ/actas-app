import { View } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { Badge, Text } from '../../components/ui';
import { useEtiquetas } from '../services/useEtiquetas';
import { etiquetasDe } from '../utils/etiquetas';

interface Props {
  ids: ReadonlyArray<string> | undefined;
  /** Cuántas se pintan antes de resumir el resto en "+N". Las filas son estrechas. */
  maximo?: number;
}

/** Las etiquetas de una reunión, en solo lectura. Sin etiquetas no pinta nada (ni hueco). */
export function EtiquetasReunion({ ids, maximo = 3 }: Props) {
  const t = useTheme();
  const { etiquetas } = useEtiquetas();
  const propias = etiquetasDe(ids, etiquetas);
  if (propias.length === 0) return null;

  const visibles = propias.slice(0, maximo);
  const resto = propias.length - visibles.length;
  return (
    <View
      accessibilityLabel={`Etiquetas: ${propias.map((e) => e.nombre).join(', ')}`}
      style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.spacing[1] + 2 }}
    >
      {visibles.map((etiqueta) => (
        <Badge key={etiqueta.id} label={etiqueta.nombre} />
      ))}
      {resto > 0 && (
        <Text variant="caption" color="text2">
          +{resto}
        </Text>
      )}
    </View>
  );
}
