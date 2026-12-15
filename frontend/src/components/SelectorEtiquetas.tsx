import { useCallback, useState } from 'react';
import { TextInput, View } from 'react-native';
import { Check, Plus } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { Button, Text } from '../../components/ui';
import { PressableEscala } from './PressableEscala';
import { ErrorApi } from '../services/api';
import { useEtiquetas } from '../services/useEtiquetas';
import { alternarSeleccion, errorNombreEtiqueta, LONGITUD_MAXIMA_ETIQUETA } from '../utils/etiquetas';

interface Props {
  seleccion: ReadonlyArray<string>;
  onCambiar: (ids: string[]) => void;
  /** Mientras se guarda fuera (p. ej. en el detalle): no se puede cambiar a mitad. */
  deshabilitado?: boolean;
}

/**
 * Elige entre las etiquetas del usuario (varias a la vez) y permite crear una
 * nueva sin salir: nace ya marcada, porque quien la escribe aquí es para esta
 * reunión. Renombrar y borrar viven en Ajustes (`GestionEtiquetas`).
 */
export function SelectorEtiquetas({ seleccion, onCambiar, deshabilitado = false }: Props) {
  const t = useTheme();
  const { etiquetas, crear } = useEtiquetas();
  const [nuevo, setNuevo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [creando, setCreando] = useState(false);
  const [enfocado, setEnfocado] = useState(false);

  const anadir = useCallback(async () => {
    const mensaje = errorNombreEtiqueta(nuevo, etiquetas);
    if (nuevo.trim().length === 0) return;
    if (mensaje) {
      setError(mensaje);
      return;
    }
    setError(null);
    setCreando(true);
    try {
      const creada = await crear(nuevo);
      onCambiar([...seleccion, creada.id]);
      setNuevo('');
    } catch (err) {
      // El backend decide: aquí solo se muestra su mensaje cuando es uno de los nuestros.
      setError(err instanceof ErrorApi ? err.message : 'No se pudo crear la etiqueta. Inténtalo de nuevo.');
    } finally {
      setCreando(false);
    }
  }, [nuevo, etiquetas, crear, onCambiar, seleccion]);

  const hayTexto = nuevo.trim().length > 0;

  return (
    <View style={{ gap: t.spacing[3] }}>
      {etiquetas.length > 0 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing[2] }}>
          {etiquetas.map((etiqueta) => {
            const marcada = seleccion.includes(etiqueta.id);
            return (
              <PressableEscala
                key={etiqueta.id}
                disabled={deshabilitado}
                onPress={() => onCambiar(alternarSeleccion(seleccion, etiqueta.id))}
                escala={0.94}
                accessibilityRole="checkbox"
                accessibilityLabel={etiqueta.nombre}
                accessibilityState={{ checked: marcada, disabled: deshabilitado }}
                style={{
                  height: 32,
                  paddingHorizontal: t.spacing[3],
                  borderRadius: t.radius.full,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: t.spacing[1] + 2,
                  backgroundColor: marcada ? t.colors.text : t.colors.surface,
                  borderWidth: marcada ? 0 : 1,
                  borderColor: t.colors.borderStrong,
                  opacity: deshabilitado ? 0.6 : 1,
                }}
              >
                {marcada && <Check size={14} color={t.colors.bg} strokeWidth={2} />}
                <Text variant="label" style={{ color: marcada ? t.colors.bg : t.colors.text2 }}>
                  {etiqueta.nombre}
                </Text>
              </PressableEscala>
            );
          })}
        </View>
      )}

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: t.spacing[2],
          height: t.size.controlLg,
          paddingLeft: t.spacing[3],
          paddingRight: hayTexto ? t.spacing[1] : t.spacing[3],
          borderRadius: t.radius.md,
          borderWidth: 1,
          borderColor: error ? t.colors.danger : enfocado ? t.colors.brand : t.colors.borderStrong,
          backgroundColor: t.colors.surface,
          boxShadow: `0 0 0 3px ${error ? t.colors.dangerSoft : enfocado ? t.colors.brandSoft : 'transparent'}`,
        }}
      >
        <Plus size={20} color={t.colors.text2} strokeWidth={1.6} />
        <TextInput
          value={nuevo}
          onChangeText={(texto) => {
            setNuevo(texto);
            setError(null);
          }}
          onSubmitEditing={anadir}
          onFocus={() => setEnfocado(true)}
          onBlur={() => setEnfocado(false)}
          editable={!deshabilitado && !creando}
          maxLength={LONGITUD_MAXIMA_ETIQUETA + 10}
          placeholder="Nueva etiqueta"
          placeholderTextColor={t.colors.text3}
          returnKeyType="done"
          blurOnSubmit={false}
          accessibilityLabel="Nueva etiqueta"
          style={[t.typography.body, { flex: 1, color: t.colors.text, fontSize: 15, paddingVertical: 0, outlineStyle: 'none' } as never]}
        />
        {hayTexto && <Button label="Crear" variant="ghost" size="md" loading={creando} onPress={anadir} />}
      </View>
      {error && (
        <Text variant="caption" color="danger" accessibilityRole="alert">
          {error}
        </Text>
      )}
    </View>
  );
}
