import { StyleSheet, Text, View } from "react-native";

import { colores, espacio, radio, tipografia } from "@/constantes/tema";
import type { Cotizacion } from "@/tipos/cotizaciones";
import { formatoFechaLarga } from "@/utilidades/fechas";
import { formatoMoneda } from "@/utilidades/formatos";

import { InsigniaEstado } from "./InsigniaEstado";

interface Props {
  cotizacion: Cotizacion;
}

/** Detalle completo de una cotización (datos generales, servicios e importes). */
export function ResumenCotizacion({ cotizacion }: Props) {
  return (
    <View style={estilos.contenedor}>
      <View style={estilos.tarjeta}>
        <Text style={estilos.folio}>Folio {cotizacion.id_cotizacion}</Text>
        <Text style={estilos.cliente}>{cotizacion.cliente}</Text>
        <Text style={estilos.secundario}>Tel. {cotizacion.telefono_cliente}</Text>
        <Text style={estilos.secundario}>Generada el {formatoFechaLarga(cotizacion.fecha)}</Text>
        <InsigniaEstado estado={cotizacion.estado} />
        {cotizacion.observaciones ? (
          <Text style={estilos.observaciones}>{cotizacion.observaciones}</Text>
        ) : null}
      </View>

      <View style={estilos.tabla}>
        <View style={[estilos.fila, estilos.encabezado]}>
          <Text style={[estilos.celdaServicio, estilos.textoEncabezado]}>Servicio</Text>
          <Text style={[estilos.celdaCantidad, estilos.textoEncabezado]}>Cant.</Text>
          <Text style={[estilos.celdaImporte, estilos.textoEncabezado]}>Subtotal</Text>
        </View>
        {cotizacion.detalles.map((detalle) => (
          <View key={detalle.id_detalle} style={estilos.fila}>
            <View style={estilos.celdaServicio}>
              <Text style={estilos.nombreServicio}>{detalle.servicio}</Text>
              <Text style={estilos.precio}>{formatoMoneda(detalle.precio_unitario)} c/u</Text>
            </View>
            <Text style={estilos.celdaCantidad}>{detalle.cantidad}</Text>
            <Text style={[estilos.celdaImporte, estilos.importe]}>{formatoMoneda(detalle.subtotal)}</Text>
          </View>
        ))}
        <View style={[estilos.fila, estilos.filaTotal]}>
          <Text style={estilos.etiquetaTotal}>Total</Text>
          <Text style={estilos.valorTotal}>{formatoMoneda(cotizacion.total)}</Text>
        </View>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  contenedor: {
    gap: espacio.md,
  },
  tarjeta: {
    backgroundColor: colores.primarioClaro,
    borderRadius: radio.lg,
    padding: espacio.lg,
    gap: 4,
  },
  folio: {
    fontSize: tipografia.mini,
    fontWeight: "700",
    color: colores.primario,
    textTransform: "uppercase",
  },
  cliente: {
    fontSize: tipografia.subtitulo,
    fontWeight: "700",
    color: colores.texto,
  },
  secundario: {
    fontSize: tipografia.pequeno,
    color: colores.textoSecundario,
  },
  observaciones: {
    marginTop: espacio.xs,
    fontSize: tipografia.pequeno,
    color: colores.texto,
  },
  tabla: {
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radio.lg,
    overflow: "hidden",
  },
  fila: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: espacio.md,
    paddingVertical: espacio.md,
    borderBottomWidth: 1,
    borderBottomColor: colores.borde,
    gap: espacio.sm,
  },
  encabezado: {
    backgroundColor: colores.fondo,
    paddingVertical: espacio.sm,
  },
  textoEncabezado: {
    fontSize: tipografia.mini,
    fontWeight: "700",
    color: colores.textoSecundario,
    textTransform: "uppercase",
  },
  celdaServicio: {
    flex: 1,
  },
  celdaCantidad: {
    width: 44,
    textAlign: "center",
    fontSize: tipografia.cuerpo,
    color: colores.texto,
  },
  celdaImporte: {
    width: 100,
    textAlign: "right",
  },
  nombreServicio: {
    fontSize: tipografia.cuerpo,
    color: colores.texto,
  },
  precio: {
    fontSize: tipografia.mini,
    color: colores.textoSecundario,
  },
  importe: {
    fontSize: tipografia.cuerpo,
    fontWeight: "600",
    color: colores.texto,
  },
  filaTotal: {
    justifyContent: "space-between",
    backgroundColor: colores.primario,
    borderBottomWidth: 0,
  },
  etiquetaTotal: {
    fontSize: tipografia.subtitulo,
    fontWeight: "700",
    color: colores.blanco,
  },
  valorTotal: {
    fontSize: tipografia.subtitulo,
    fontWeight: "700",
    color: colores.blanco,
  },
});
