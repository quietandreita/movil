import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { colores, espacio, tipografia } from "@/constantes/tema";

interface Props {
  texto?: string;
  /** true ocupa toda la pantalla; false se muestra en línea dentro de un formulario o lista */
  completo?: boolean;
}

export function Cargando({ texto = "Cargando...", completo = false }: Props) {
  return (
    <View style={[estilos.contenedor, completo && estilos.completo]}>
      <ActivityIndicator size="large" color={colores.primario} />
      <Text style={estilos.texto}>{texto}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  contenedor: {
    alignItems: "center",
    justifyContent: "center",
    padding: espacio.xl,
    gap: espacio.sm,
  },
  completo: {
    flex: 1,
    backgroundColor: colores.fondo,
  },
  texto: {
    fontSize: tipografia.pequeno,
    color: colores.textoSecundario,
  },
});
