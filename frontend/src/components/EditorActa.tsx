import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Plus, X } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { useBreakpoint } from '../../theme/useBreakpoint';
import { Text, Button, Input, Aviso } from '../../components/ui';
import { aSeccionesEditables, type SeccionEditable } from '../utils/markdownActa';
import type { SeccionResumen } from '../types';

interface Props {
  secciones: ReadonlyArray<SeccionResumen>;
  guardando: boolean;
  error: string | null;
  onCerrarError: () => void;
  /** Guarda lo editado como versión revisada. */
  onGuardar: (secciones: SeccionEditable[]) => void;
  /** Da por buena la versión actual tal cual: también deja constancia de la revisión. */
  onDarPorRevisada: () => void;
  onCancelar: () => void;
}

const LINEAS_MINIMAS = 3;
/** Caracteres que caben por línea, aproximados: el campo crece con las líneas que se parten, no solo con los saltos. */
const CARACTERES_POR_LINEA = { movil: 34, ancho: 64 } as const;

function lineasVisibles(texto: string, caracteresPorLinea: number): number {
  const ocupadas = texto.split('\n').reduce((total, linea) => total + Math.max(1, Math.ceil(linea.length / caracteresPorLinea)), 0);
  return Math.max(LINEAS_MINIMAS, ocupadas + 1);
}

/**
 * Revisión del acta por secciones (ADR-010): título y un punto por línea, sin
 * que quien la revisa vea sintaxis Markdown. El estado vive aquí y solo sale
 * al guardar; cancelar lo descarta sin tocar lo mostrado.
 */
export function EditorActa({ secciones, guardando, error, onCerrarError, onGuardar, onDarPorRevisada, onCancelar }: Props) {
  const t = useTheme();
  const caracteresPorLinea = CARACTERES_POR_LINEA[useBreakpoint() === 'movil' ? 'movil' : 'ancho'];
  const [editables, setEditables] = useState<SeccionEditable[]>(() => aSeccionesEditables(secciones));
  const [modificada, setModificada] = useState(false);

  const cambiar = (indice: number, cambio: Partial<SeccionEditable>) => {
    setEditables((actuales) => actuales.map((seccion, i) => (i === indice ? { ...seccion, ...cambio } : seccion)));
    setModificada(true);
  };

  const quitar = (indice: number) => {
    setEditables((actuales) => actuales.filter((_, i) => i !== indice));
    setModificada(true);
  };

  const añadir = () => {
    setEditables((actuales) => [...actuales, { titulo: '', texto: '' }]);
    setModificada(true);
  };

  const sinContenido = editables.every((seccion) => !seccion.texto.trim());

  return (
    <View style={{ gap: t.spacing[5] }}>
      <View style={{ gap: t.spacing[1] }}>
        <Text variant="titleSm" accessibilityRole="header">
          Revisar acta
        </Text>
        <Text variant="caption" color="text2">
          Corrige lo que haga falta: un punto por línea. Al guardar queda como acta revisada; la versión de la IA se conserva.
        </Text>
      </View>

      {editables.map((seccion, indice) => {
        const lineas = lineasVisibles(seccion.texto, caracteresPorLinea);
        return (
          <View
            key={indice}
            style={{
              gap: t.spacing[3],
              padding: t.spacing[4],
              borderRadius: t.radius.lg,
              borderWidth: 1,
              borderColor: t.colors.border,
              backgroundColor: t.colors.surface,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: t.spacing[2] }}>
              <View style={{ flex: 1 }}>
                <Input
                  label="Título de la sección"
                  value={seccion.titulo}
                  onChangeText={(titulo) => cambiar(indice, { titulo })}
                  placeholder="Ej. Acuerdos"
                />
              </View>
              <Pressable
                onPress={() => quitar(indice)}
                accessibilityRole="button"
                accessibilityLabel={`Quitar la sección ${seccion.titulo || indice + 1}`}
                style={{ width: t.size.touchMin, height: t.size.touchMin, alignItems: 'center', justifyContent: 'center' }}
              >
                <X size={t.size.iconMd} color={t.colors.text2} strokeWidth={1.6} />
              </Pressable>
            </View>
            <Input
              label="Puntos"
              value={seccion.texto}
              onChangeText={(texto) => cambiar(indice, { texto })}
              placeholder="Un punto por línea"
              lineas={lineas}
            />
          </View>
        );
      })}

      <Button label="Añadir sección" variant="ghost" icon={(c) => <Plus size={t.size.iconSm} color={c} strokeWidth={1.6} />} onPress={añadir} />

      {error && <Aviso tono="error" mensaje={error} onCerrar={onCerrarError} />}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: t.spacing[2] }}>
        <Button label="Cancelar" variant="ghost" onPress={onCancelar} disabled={guardando} />
        {/* Sin cambios, guardar y "dar por revisada" son lo mismo: se ofrece solo lo que se va a hacer. */}
        {modificada ? (
          <Button label="Guardar revisión" loading={guardando} disabled={sinContenido} onPress={() => onGuardar(editables)} />
        ) : (
          <Button label="Dar por revisada" loading={guardando} onPress={onDarPorRevisada} />
        )}
      </View>
    </View>
  );
}
