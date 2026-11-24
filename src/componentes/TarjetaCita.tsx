import { Pressable, StyleSheet, Text, View } from "react-native";

import { colores, espacio, radio, tipografia } from "@/constantes/tema";
import type { Cita } from "@/tipos/citas";
import { formatoFechaCorta } from "@/utilidades/fechas";

import { InsigniaEstado } from "./InsigniaEstado";

interface Props {
  cita: Cita;
  onPress?: () => void;
  /** Muestra también la fecha (en búsquedas); en la agenda solo hace falta la hora */
  mostrarFecha?: boolean;
}

export function TarjetaCita({ cita, onPress, mostrarFecha = false }: Props) {
  const cancelada = cita.estado === "Cancelada";

  return (
    <Pressable
      accessibilityRole={onPress ? "button" : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [estilos.tarjeta, pressed && estilos.presionada]}
    >
      <View style={estilos.tiempo}>
        <Text style={[estilos.hora, cancelada && estilos.tachado]}>{cita.hora}</Text>
        {mostrarFecha ? <Text style={estilos.fecha}>{formatoFechaCorta(cita.fecha)}</Text> : null}
      </View>

      <View style={estilos.detalle}>
        <Text style={estilos.cliente} numberOfLines={1}>
          {cita.cliente}
        </Text>
        <Text style={estilos.servicio} numberOfLines={1}>
          {cita.servicio} · {cita.estilista} · Folio {cita.id_cita}
        </Text>
        <InsigniaEstado estado={cita.estado} />
      </View>

      {onPress ? <Text style={estilos.flecha}>›</Text> : null}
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
  tiempo: {
    width: 76,
    alignItems: "center",
    gap: 2,
  },
  hora: {
    fontSize: tipografia.subtitulo,
    fontWeight: "700",
    color: colores.primario,
  },
  tachado: {
    color: colores.textoSecundario,
    textDecorationLine: "line-through",
  },
  fecha: {
    fontSize: tipografia.mini,
    color: colores.textoSecundario,
  },
  detalle: {
    flex: 1,
    gap: 4,
  },
  cliente: {
    fontSize: tipografia.cuerpo,
    fontWeight: "600",
    color: colores.texto,
  },
  servicio: {
    fontSize: tipografia.pequeno,
    color: colores.textoSecundario,
  },
  flecha: {
    fontSize: 24,
    color: colores.textoSecundario,
  },
});
