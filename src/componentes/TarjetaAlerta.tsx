import { StyleSheet, Text, View } from "react-native";

import { colores, espacio, radio, tipografia } from "@/constantes/tema";
import type { AlertaInventario } from "@/tipos/inventario";
import { formatoFechaHora } from "@/utilidades/fechas";

import { Boton } from "./Boton";
import { InsigniaEstado } from "./InsigniaEstado";

interface Props {
  alerta: AlertaInventario;
  onGenerarSolicitud: () => void;
}

/** Interfaz 6.2.14: producto, stock actual, stock mínimo, mensaje, fecha y estado. */
export function TarjetaAlerta({ alerta, onGenerarSolicitud }: Props) {
  return (
    <View style={[estilos.tarjeta, alerta.sigue_bajo && estilos.tarjetaActiva]}>
      <View style={estilos.encabezado}>
        <Text style={estilos.producto}>{alerta.producto}</Text>
        <InsigniaEstado estado={alerta.estado} />
      </View>

      <Text style={estilos.mensaje}>{alerta.mensaje}</Text>

      <View style={estilos.datos}>
        <Text style={estilos.dato}>
          Stock actual: <Text style={[estilos.numero, alerta.sigue_bajo && estilos.numeroBajo]}>{alerta.stock_actual}</Text>
        </Text>
        <Text style={estilos.dato}>
          Mínimo: <Text style={estilos.numero}>{alerta.stock_minimo}</Text>
        </Text>
      </View>
      <Text style={estilos.fecha}>
        {formatoFechaHora(alerta.fecha_registro)} · {alerta.proveedor}
      </Text>

      {alerta.sigue_bajo ? (
        <Boton titulo="Generar solicitud de reposición" variante="secundario" onPress={onGenerarSolicitud} />
      ) : (
        <Text style={estilos.repuesto}>El producto ya fue repuesto por encima de su mínimo.</Text>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  tarjeta: {
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radio.md,
    padding: espacio.md,
    gap: espacio.sm,
    backgroundColor: colores.superficie,
  },
  tarjetaActiva: {
    borderLeftWidth: 5,
    borderLeftColor: colores.aviso,
  },
  encabezado: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: espacio.sm,
  },
  producto: {
    flex: 1,
    fontSize: tipografia.cuerpo,
    fontWeight: "700",
    color: colores.texto,
  },
  mensaje: {
    fontSize: tipografia.pequeno,
    color: colores.texto,
    lineHeight: 20,
  },
  datos: {
    flexDirection: "row",
    gap: espacio.lg,
  },
  dato: {
    fontSize: tipografia.pequeno,
    color: colores.textoSecundario,
  },
  numero: {
    fontWeight: "700",
    color: colores.texto,
  },
  numeroBajo: {
    color: colores.aviso,
  },
  fecha: {
    fontSize: tipografia.mini,
    color: colores.textoSecundario,
  },
  repuesto: {
    fontSize: tipografia.pequeno,
    color: colores.exito,
  },
});
