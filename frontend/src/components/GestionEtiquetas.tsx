import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { Pencil, Trash2 } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { Aviso, Button, Input, Text } from '../../components/ui';
import { HojaOpciones, type OpcionHoja } from './HojaOpciones';
import { PressableEscala } from './PressableEscala';
import { ErrorApi } from '../services/api';
import { useEtiquetas } from '../services/useEtiquetas';
import { errorNombreEtiqueta, LONGITUD_MAXIMA_ETIQUETA } from '../utils/etiquetas';
import type { Etiqueta } from '../types';

const OPCIONES_BORRAR: ReadonlyArray<OpcionHoja<'eliminar' | 'cancelar'>> = [
  { id: 'eliminar', titulo: 'Eliminar etiqueta', icono: Trash2, destructiva: true },
  { id: 'cancelar', titulo: 'Cancelar' },
];

/**
 * Renombrar y borrar las etiquetas del usuario (Ajustes). Crearlas y ponerlas
 * se hace donde se usan: al programar, al grabar y en el detalle del acta.
 */
export function GestionEtiquetas() {
  const t = useTheme();
  const { etiquetas, asignaciones, renombrar, eliminar } = useEtiquetas();
  const [editando, setEditando] = useState<Etiqueta | null>(null);
  const [nombre, setNombre] = useState('');
  const [errorNombre, setErrorNombre] = useState<string | undefined>();
  const [guardando, setGuardando] = useState(false);
  const [aBorrar, setABorrar] = useState<Etiqueta | null>(null);
  const [error, setError] = useState<string | null>(null);

  const usos = useCallback(
    (etiquetaId: string) => Object.values(asignaciones).filter((ids) => ids.includes(etiquetaId)).length,
    [asignaciones],
  );

  const empezarEdicion = (etiqueta: Etiqueta) => {
    setEditando(etiqueta);
    setNombre(etiqueta.nombre);
    setErrorNombre(undefined);
  };

  const guardar = useCallback(async () => {
    if (!editando) return;
    const mensaje = errorNombreEtiqueta(nombre, etiquetas, editando.id);
    if (mensaje) {
      setErrorNombre(mensaje);
      return;
    }
    setGuardando(true);
    try {
      await renombrar(editando.id, nombre);
      setEditando(null);
    } catch (err) {
      setErrorNombre(err instanceof ErrorApi ? err.message : 'No se pudo renombrar la etiqueta.');
    } finally {
      setGuardando(false);
    }
  }, [editando, nombre, etiquetas, renombrar]);

  const confirmarBorrado = useCallback(
    async (opcion: 'eliminar' | 'cancelar') => {
      const etiqueta = aBorrar;
      setABorrar(null);
      if (opcion === 'cancelar' || !etiqueta) return;
      setError(null);
      try {
        await eliminar(etiqueta.id);
      } catch (err) {
        setError(err instanceof ErrorApi ? err.message : 'No se pudo eliminar la etiqueta.');
      }
    },
    [aBorrar, eliminar],
  );

  return (
    <View>
      <Text variant="overline" color="text2" style={{ marginTop: t.spacing[6], marginBottom: t.spacing[2] }}>
        Etiquetas
      </Text>
      {error && (
        <View style={{ marginBottom: t.spacing[2] }}>
          <Aviso tono="error" mensaje={error} onCerrar={() => setError(null)} />
        </View>
      )}
      <View
        style={{
          backgroundColor: t.colors.surface,
          borderWidth: 1,
          borderColor: t.colors.border,
          borderRadius: t.radius.lg,
          overflow: 'hidden',
        }}
      >
        {etiquetas.length === 0 ? (
          <Text variant="caption" color="text2" style={{ padding: t.spacing[4] }}>
            Aún no tienes etiquetas. Crea una al programar o grabar una reunión, o desde el detalle de un acta.
          </Text>
        ) : (
          etiquetas.map((etiqueta, i) => (
            <View key={etiqueta.id} style={{ borderTopWidth: i === 0 ? 0 : 1, borderTopColor: t.colors.border, padding: t.spacing[3] }}>
              {editando?.id === etiqueta.id ? (
                <View style={{ gap: t.spacing[2] }}>
                  <Input
                    label="Nombre"
                    value={nombre}
                    onChangeText={(texto) => {
                      setNombre(texto);
                      setErrorNombre(undefined);
                    }}
                    onSubmitEditing={guardar}
                    maxLength={LONGITUD_MAXIMA_ETIQUETA + 10}
                    error={errorNombre}
                    autoFocus
                  />
                  <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: t.spacing[2] }}>
                    <Button label="Cancelar" variant="ghost" size="sm" disabled={guardando} onPress={() => setEditando(null)} />
                    <Button label="Guardar" size="sm" loading={guardando} onPress={guardar} />
                  </View>
                </View>
              ) : (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing[3] }}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text variant="bodyStrong" numberOfLines={1}>
                      {etiqueta.nombre}
                    </Text>
                    <Text variant="caption" color="text2">
                      {usos(etiqueta.id) === 1 ? '1 reunión' : `${usos(etiqueta.id)} reuniones`}
                    </Text>
                  </View>
                  <PressableEscala
                    onPress={() => empezarEdicion(etiqueta)}
                    accessibilityRole="button"
                    accessibilityLabel={`Renombrar ${etiqueta.nombre}`}
                    style={{ width: t.size.touchMin, height: t.size.touchMin, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <Pencil size={18} color={t.colors.text2} strokeWidth={1.6} />
                  </PressableEscala>
                  <PressableEscala
                    onPress={() => setABorrar(etiqueta)}
                    accessibilityRole="button"
                    accessibilityLabel={`Eliminar ${etiqueta.nombre}`}
                    style={{ width: t.size.touchMin, height: t.size.touchMin, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <Trash2 size={18} color={t.colors.danger} strokeWidth={1.6} />
                  </PressableEscala>
                </View>
              )}
            </View>
          ))
        )}
      </View>

      <HojaOpciones
        visible={aBorrar !== null}
        titulo={`¿Eliminar "${aBorrar?.nombre ?? ''}"?`}
        descripcion="Se quita de todas las reuniones que la tengan. Las reuniones no se borran."
        opciones={OPCIONES_BORRAR}
        onSeleccionar={confirmarBorrado}
        onCerrar={() => confirmarBorrado('cancelar')}
      />
    </View>
  );
}
