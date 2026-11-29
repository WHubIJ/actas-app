import React, { useState } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { Text } from './Text';

export type InputProps = TextInputProps & {
  label: string;
  /** Ayuda bajo el campo. Si hay `error`, se muestra el error en su lugar. */
  help?: string;
  /** Texto de error: qué falta y cómo arreglarlo. */
  error?: string;
  /** `success` pinta la ayuda en verde (p. ej. "Coinciden"); por defecto es texto secundario. */
  helpTone?: 'neutral' | 'success';
  /** Icono a la izquierda; recibe el color correcto. */
  icon?: (color: string) => React.ReactNode;
  /** Elemento a la derecha (p. ej. mostrar/ocultar contraseña). */
  right?: React.ReactNode;
  /** 36 en formularios de escritorio, 44 en acceso y móvil. */
  height?: 36 | 44;
  /**
   * Campo de varias líneas con alto para este número de líneas: sustituye a
   * `height` y activa `multiline`. El texto empieza arriba, no centrado.
   */
  lineas?: number;
};

const ALTO_LINEA = 22;

export function Input({ label, help, helpTone = 'neutral', error, icon, right, height = 44, lineas, onFocus, onBlur, style, ...rest }: InputProps) {
  const t = useTheme();
  const c = t.colors;
  const [focused, setFocused] = useState(false);
  const borderColor = error ? c.danger : focused ? c.brand : c.borderStrong;
  const halo = error ? c.dangerSoft : focused ? c.brandSoft : 'transparent';

  return (
    <View style={{ gap: 6 }}>
      <Text variant="label" style={{ fontSize: 13 }}>
        {label}
      </Text>
      <View
        style={{
          height: lineas ? lineas * ALTO_LINEA + t.spacing[5] : height,
          flexDirection: 'row',
          alignItems: lineas ? 'stretch' : 'center',
          gap: t.spacing[2],
          paddingHorizontal: t.spacing[3],
          borderRadius: t.radius.md,
          borderWidth: 1,
          borderColor,
          backgroundColor: c.surface,
          boxShadow: `0 0 0 3px ${halo}`,
        }}
      >
        {icon?.(c.text2)}
        <TextInput
          {...rest}
          multiline={lineas ? true : rest.multiline}
          accessibilityLabel={label}
          placeholderTextColor={c.text3}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          // El anillo de foco lo dibuja el contenedor (borde + halo); sin esto
          // el navegador añade su propio contorno azul encima en web. `minWidth: 0`
          // porque en web el <input> tiene un ancho mínimo propio y, en una fila
          // de dos campos, un texto largo lo ensanchaba y descuadraba el formulario.
          style={[t.typography.body, { flex: 1, minWidth: 0, color: c.text, fontSize: 15, paddingVertical: 0, outlineStyle: 'none' } as never,
            lineas ? { paddingVertical: t.spacing[2], lineHeight: ALTO_LINEA, textAlignVertical: 'top' } : null,
            style,
          ]}
        />
        {right}
      </View>
      {(error || help) && (
        <Text variant="caption" color={error ? 'danger' : helpTone === 'success' ? 'success' : 'text2'}>
          {error ?? help}
        </Text>
      )}
    </View>
  );
}
