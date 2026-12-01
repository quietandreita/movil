import { Pressable, StyleSheet, Text, View } from "react-native";

import { colores, espacio, radio, tipografia } from "@/constantes/tema";
import type { Cliente } from "@/tipos/catalogos";
import { formatoTelefono } from "@/utilidades/formatos";

interface Props {
  clienta: Cliente;
  onPress: () => void;
}

/** Renglón de la lista de clientas: nombre, teléfono y observaciones. */
export function TarjetaClienta({ clienta, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Clienta ${clienta.nombre}`}
      onPress={onPress}
      style={({ pressed }) => [estilos.tarjeta, pressed && estilos.presionada]}
    >
      <View style={estilos.textos}>
        <Text style={estilos.nombre} numberOfLines={1}>
          {clienta.nombre}
        </Text>
        <Text style={estilos.secundario}>Tel. {formatoTelefono(clienta.telefono)}</Text>
        {clienta.observaciones ? (
          <Text style={estilos.observaciones} numberOfLines={2}>
            {clienta.observaciones}
          </Text>
        ) : null}
      </View>
      <Text style={estilos.flecha}>›</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  tarjeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: espacio.md,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radio.md,
    padding: espacio.md,
    backgroundColor: colores.superficie,
  },
  presionada: {
    backgroundColor: colores.primarioClaro,
  },
  textos: {
    flex: 1,
    gap: 2,
  },
  nombre: {
    fontSize: tipografia.cuerpo,
    fontWeight: "600",
    color: colores.texto,
  },
  secundario: {
    fontSize: tipografia.pequeno,
    color: colores.textoSecundario,
  },
  observaciones: {
    fontSize: tipografia.mini,
    color: colores.textoSecundario,
    fontStyle: "italic",
  },
  flecha: {
    fontSize: tipografia.titulo,
    color: colores.textoSecundario,
  },
});
