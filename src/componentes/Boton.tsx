import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";

import { colores, espacio, radio, tipografia } from "@/constantes/tema";

type Variante = "primario" | "secundario" | "peligro";

interface Props {
  titulo: string;
  onPress: () => void;
  variante?: Variante;
  cargando?: boolean;
  deshabilitado?: boolean;
}

export function Boton({
  titulo,
  onPress,
  variante = "primario",
  cargando = false,
  deshabilitado = false,
}: Props) {
  const inactivo = deshabilitado || cargando;
  const colorTexto = variante === "secundario" ? colores.primario : colores.blanco;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactivo, busy: cargando }}
      onPress={onPress}
      disabled={inactivo}
      style={({ pressed }) => [
        estilos.base,
        estilos[variante],
        inactivo && estilos.inactivo,
        pressed && !inactivo && estilos.presionado,
      ]}
    >
      {cargando ? (
        <ActivityIndicator color={colorTexto} />
      ) : (
        <Text style={[estilos.texto, { color: colorTexto }]}>{titulo}</Text>
      )}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  base: {
    minHeight: 48,
    borderRadius: radio.md,
    paddingHorizontal: espacio.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  primario: {
    backgroundColor: colores.primario,
  },
  secundario: {
    backgroundColor: colores.superficie,
    borderWidth: 1.5,
    borderColor: colores.primario,
  },
  peligro: {
    backgroundColor: colores.error,
  },
  inactivo: {
    opacity: 0.55,
  },
  presionado: {
    opacity: 0.85,
  },
  texto: {
    fontSize: tipografia.cuerpo,
    fontWeight: "600",
  },
});
