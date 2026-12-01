import { StyleSheet, Text, View } from "react-native";

import { colores, espacio, radio, tipografia } from "@/constantes/tema";

const PALETA: Record<string, { fondo: string; texto: string }> = {
  Programada: { fondo: colores.infoFondo, texto: colores.info },
  Completada: { fondo: colores.exitoFondo, texto: colores.exito },
  Cancelada: { fondo: colores.errorFondo, texto: colores.error },
  Pendiente: { fondo: colores.avisoFondo, texto: colores.aviso },
  Aceptada: { fondo: colores.exitoFondo, texto: colores.exito },
  Rechazada: { fondo: colores.errorFondo, texto: colores.error },
  Enviada: { fondo: colores.exitoFondo, texto: colores.exito },
  Fallida: { fondo: colores.errorFondo, texto: colores.error },
  Atendida: { fondo: colores.exitoFondo, texto: colores.exito },
  "Inventario bajo": { fondo: colores.avisoFondo, texto: colores.aviso },
  Activo: { fondo: colores.exitoFondo, texto: colores.exito },
  Inactivo: { fondo: colores.errorFondo, texto: colores.error },
  Bloqueado: { fondo: colores.avisoFondo, texto: colores.aviso },
  "Tu cuenta": { fondo: colores.primario, texto: colores.blanco },
};

interface Props {
  estado: string;
}

export function InsigniaEstado({ estado }: Props) {
  const paleta = PALETA[estado] ?? { fondo: colores.primarioClaro, texto: colores.primario };

  return (
    <View style={[estilos.insignia, { backgroundColor: paleta.fondo }]}>
      <Text style={[estilos.texto, { color: paleta.texto }]}>{estado}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  insignia: {
    alignSelf: "flex-start",
    borderRadius: radio.sm,
    paddingHorizontal: espacio.sm,
    paddingVertical: 2,
  },
  texto: {
    fontSize: tipografia.mini,
    fontWeight: "700",
  },
});
