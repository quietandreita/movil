import { Pressable, StyleSheet, Text, View } from "react-native";

import { colores, espacio, radio, tipografia } from "@/constantes/tema";

interface Props {
  titulo: string;
  descripcion: string;
  onPress: () => void;
}

export function TarjetaModulo({ titulo, descripcion, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={titulo}
      onPress={onPress}
      style={({ pressed }) => [estilos.tarjeta, pressed && estilos.presionada]}
    >
      <View style={estilos.textos}>
        <Text style={estilos.titulo}>{titulo}</Text>
        <Text style={estilos.descripcion}>{descripcion}</Text>
      </View>
      <Text style={estilos.flecha}>›</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  tarjeta: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colores.superficie,
    borderRadius: radio.lg,
    borderWidth: 1,
    borderColor: colores.borde,
    borderLeftWidth: 5,
    borderLeftColor: colores.primario,
    padding: espacio.lg,
    gap: espacio.md,
  },
  presionada: {
    backgroundColor: colores.primarioClaro,
  },
  textos: {
    flex: 1,
    gap: espacio.xs,
  },
  titulo: {
    fontSize: tipografia.subtitulo,
    fontWeight: "700",
    color: colores.texto,
  },
  descripcion: {
    fontSize: tipografia.pequeno,
    color: colores.textoSecundario,
  },
  flecha: {
    fontSize: 28,
    color: colores.primario,
  },
});
