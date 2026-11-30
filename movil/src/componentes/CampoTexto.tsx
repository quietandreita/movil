import type { Ref } from "react";
import { StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";

import { colores, espacio, radio, tipografia } from "@/constantes/tema";

interface Props extends Omit<TextInputProps, "style"> {
  etiqueta: string;
  error?: string;
  ref?: Ref<TextInput>;
}

export function CampoTexto({ etiqueta, error, multiline, ref, ...props }: Props) {
  return (
    <View style={estilos.contenedor}>
      <Text style={estilos.etiqueta}>{etiqueta}</Text>
      <TextInput
        {...props}
        ref={ref}
        multiline={multiline}
        accessibilityLabel={etiqueta}
        placeholderTextColor={colores.textoSecundario}
        style={[
          estilos.entrada,
          multiline && estilos.multilinea,
          error ? estilos.entradaError : null,
        ]}
      />
      {error ? <Text style={estilos.error}>{error}</Text> : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  contenedor: {
    gap: espacio.xs,
  },
  etiqueta: {
    fontSize: tipografia.pequeno,
    fontWeight: "600",
    color: colores.texto,
  },
  entrada: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radio.md,
    backgroundColor: colores.superficie,
    paddingHorizontal: espacio.md,
    fontSize: tipografia.cuerpo,
    color: colores.texto,
  },
  multilinea: {
    minHeight: 96,
    paddingTop: espacio.md,
    textAlignVertical: "top",
  },
  entradaError: {
    borderColor: colores.error,
  },
  error: {
    fontSize: tipografia.mini,
    color: colores.error,
  },
});
