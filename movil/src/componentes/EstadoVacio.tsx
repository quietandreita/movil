import { StyleSheet, Text, View } from "react-native";

import { colores, espacio, radio, tipografia } from "@/constantes/tema";

interface Props {
  titulo: string;
  texto?: string;
}

export function EstadoVacio({ titulo, texto }: Props) {
  return (
    <View style={estilos.contenedor}>
      <Text style={estilos.titulo}>{titulo}</Text>
      {texto ? <Text style={estilos.texto}>{texto}</Text> : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  contenedor: {
    alignItems: "center",
    padding: espacio.xl,
    gap: espacio.xs,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colores.borde,
    borderRadius: radio.lg,
  },
  titulo: {
    fontSize: tipografia.cuerpo,
    fontWeight: "600",
    color: colores.texto,
    textAlign: "center",
  },
  texto: {
    fontSize: tipografia.pequeno,
    color: colores.textoSecundario,
    textAlign: "center",
  },
});
