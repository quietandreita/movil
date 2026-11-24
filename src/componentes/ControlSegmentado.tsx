import { Pressable, StyleSheet, Text, View } from "react-native";

import { colores, espacio, radio, tipografia } from "@/constantes/tema";

interface Props<T extends string> {
  etiqueta: string;
  opciones: readonly T[];
  valor: T;
  onCambiar: (valor: T) => void;
  deshabilitado?: boolean;
}

/** Selección entre pocas opciones fijas (por ejemplo, Entrada / Salida). */
export function ControlSegmentado<T extends string>({
  etiqueta,
  opciones,
  valor,
  onCambiar,
  deshabilitado = false,
}: Props<T>) {
  return (
    <View style={estilos.contenedor}>
      <Text style={estilos.etiqueta}>{etiqueta}</Text>
      <View style={estilos.grupo}>
        {opciones.map((opcion) => {
          const activa = opcion === valor;
          return (
            <Pressable
              key={opcion}
              accessibilityRole="button"
              accessibilityState={{ selected: activa, disabled: deshabilitado }}
              disabled={deshabilitado}
              onPress={() => onCambiar(opcion)}
              style={[estilos.opcion, activa && estilos.opcionActiva]}
            >
              <Text style={[estilos.texto, activa && estilos.textoActivo]}>{opcion}</Text>
            </Pressable>
          );
        })}
      </View>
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
  grupo: {
    flexDirection: "row",
    borderWidth: 1,
    borderColor: colores.primario,
    borderRadius: radio.md,
    overflow: "hidden",
  },
  opcion: {
    flex: 1,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colores.superficie,
  },
  opcionActiva: {
    backgroundColor: colores.primario,
  },
  texto: {
    fontSize: tipografia.cuerpo,
    fontWeight: "600",
    color: colores.primario,
  },
  textoActivo: {
    color: colores.blanco,
  },
});
