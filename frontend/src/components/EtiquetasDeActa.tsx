import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { Tag } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { Aviso, Button, Text } from '../../components/ui';
import { EtiquetasReunion } from './EtiquetasReunion';
import { SelectorEtiquetas } from './SelectorEtiquetas';
import { ErrorApi } from '../services/api';
import { useEtiquetas } from '../services/useEtiquetas';

/**
 * Etiquetas de una reunión en su detalle: las actuales en solo lectura y, bajo
 * "Etiquetar", el selector. Cada cambio se guarda al momento (sin botón
 * "Guardar"): el estado que se ve es el que el backend ya confirmó.
 */
export function EtiquetasDeActa({ reunionId }: { reunionId: string }) {
  const t = useTheme();
  const { asignaciones, asignar } = useEtiquetas();
  const ids = asignaciones[reunionId] ?? [];
  const [editando, setEditando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cambiar = useCallback(
    async (nuevos: string[]) => {
      setError(null);
      setGuardando(true);
      try {
        await asignar(reunionId, nuevos);
      } catch (err) {
        setError(err instanceof ErrorApi ? err.message : 'No se pudieron guardar las etiquetas.');
      } finally {
        setGuardando(false);
      }
    },
    [asignar, reunionId],
  );

  return (
    <View style={{ gap: t.spacing[3] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: t.spacing[2] }}>
        <EtiquetasReunion ids={ids} maximo={6} />
        <Button
          label={editando ? 'Listo' : ids.length > 0 ? 'Editar etiquetas' : 'Etiquetar'}
          variant="ghost"
          size="sm"
          icon={(c) => <Tag size={t.size.iconSm} color={c} strokeWidth={1.6} />}
          onPress={() => setEditando((e) => !e)}
        />
        {ids.length === 0 && !editando && (
          <Text variant="caption" color="text2">
            Sin etiquetas
          </Text>
        )}
      </View>
      {editando && <SelectorEtiquetas seleccion={ids} onCambiar={cambiar} deshabilitado={guardando} />}
      {error && <Aviso tono="error" mensaje={error} onCerrar={() => setError(null)} />}
    </View>
  );
}
