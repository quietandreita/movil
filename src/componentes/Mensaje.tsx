import { StyleSheet, Text, View } from "react-native";

import { colores, espacio, radio, tipografia } from "@/constantes/tema";

type TipoMensaje = "error" | "exito" | "aviso" | "info";

interface Props {
  tipo: TipoMensaje;
  texto: string | null | undefined;
}

const PALETA: Record<TipoMensaje, { fondo: string; texto: string }> = {
  error: { fondo: colores.errorFondo, texto: colores.error },
  exito: { fondo: colores.exitoFondo, texto: colores.exito },
  aviso: { fondo: colores.avisoFondo, texto: colores.aviso },
  info: { fondo: colores.infoFondo, texto: colores.info },
};

export function Mensaje({ tipo, texto }: Props) {
  if (!texto) {
    return null;
  }
  const paleta = PALETA[tipo];

  return (
    <View
      accessibilityRole={tipo === "error" ? "alert" : undefined}
      style={[estilos.caja, { backgroundColor: paleta.fondo, borderLeftColor: paleta.texto }]}
    >
      <Text style={[estilos.texto, { color: paleta.texto }]}>{texto}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: {
    borderLeftWidth: 4,
    borderRadius: radio.sm,
    padding: espacio.md,
  },
  texto: {
    fontSize: tipografia.pequeno,
    lineHeight: 20,
  },
});
