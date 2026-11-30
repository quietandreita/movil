import { Pressable, StyleSheet, Text, View } from "react-native";

import { colores, espacio, radio, tipografia } from "@/constantes/tema";
import type { CotizacionResumen } from "@/tipos/cotizaciones";
import { formatoFechaCorta } from "@/utilidades/fechas";
import { formatoMoneda } from "@/utilidades/formatos";

import { InsigniaEstado } from "./InsigniaEstado";

interface Props {
  cotizacion: CotizacionResumen;
  onPress: () => void;
}

export function TarjetaCotizacion({ cotizacion, onPress }: Props) {
  const servicios = cotizacion.num_servicios === 1 ? "1 servicio" : `${cotizacion.num_servicios} servicios`;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [estilos.tarjeta, pressed && estilos.presionada]}
    >
      <View style={estilos.detalle}>
        <Text style={estilos.folio}>
          Folio {cotizacion.id_cotizacion} · {formatoFechaCorta(cotizacion.fecha)}
        </Text>
        <Text style={estilos.cliente} numberOfLines={1}>
          {cotizacion.cliente}
        </Text>
        <Text style={estilos.servicios}>{servicios}</Text>
        <InsigniaEstado estado={cotizacion.estado} />
      </View>
      <View style={estilos.derecha}>
        <Text style={estilos.total}>{formatoMoneda(cotizacion.total)}</Text>
        <Text style={estilos.flecha}>›</Text>
      </View>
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
  detalle: {
    flex: 1,
    gap: 4,
  },
  folio: {
    fontSize: tipografia.mini,
    fontWeight: "700",
    color: colores.textoSecundario,
  },
  cliente: {
    fontSize: tipografia.cuerpo,
    fontWeight: "600",
    color: colores.texto,
  },
  servicios: {
    fontSize: tipografia.pequeno,
    color: colores.textoSecundario,
  },
  derecha: {
    alignItems: "flex-end",
    gap: 2,
  },
  total: {
    fontSize: tipografia.cuerpo,
    fontWeight: "700",
    color: colores.primario,
  },
  flecha: {
    fontSize: 24,
    color: colores.textoSecundario,
  },
});
