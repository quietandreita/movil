import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";

import { colores, espacio, radio, tipografia } from "@/constantes/tema";
import type { Cita } from "@/tipos/citas";
import { formatoFechaLarga } from "@/utilidades/fechas";

import { InsigniaEstado } from "./InsigniaEstado";

interface Props {
  cita: Cita;
}

function Fila({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <View style={estilos.fila}>
      <Text style={estilos.etiqueta}>{etiqueta}</Text>
      {typeof children === "string" ? <Text style={estilos.valor}>{children}</Text> : children}
    </View>
  );
}

/** Datos completos de una cita (detalle de agenda, modificar y cancelar). */
export function ResumenCita({ cita }: Props) {
  return (
    <View style={estilos.tarjeta}>
      <Fila etiqueta="Folio">{`#${cita.id_cita}`}</Fila>
      <Fila etiqueta="Clienta">{cita.cliente}</Fila>
      <Fila etiqueta="Teléfono">{cita.telefono_cliente}</Fila>
      <Fila etiqueta="Servicio">{cita.servicio}</Fila>
      <Fila etiqueta="Atiende">{cita.estilista}</Fila>
      <Fila etiqueta="Fecha">{formatoFechaLarga(cita.fecha)}</Fila>
      <Fila etiqueta="Hora">{`${cita.hora} h`}</Fila>
      <Fila etiqueta="Estado">
        <InsigniaEstado estado={cita.estado} />
      </Fila>
      <Fila etiqueta="Registrada por">{cita.registrada_por}</Fila>
      <Fila etiqueta="Observaciones">{cita.observaciones || "Sin observaciones"}</Fila>
    </View>
  );
}

const estilos = StyleSheet.create({
  tarjeta: {
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radio.lg,
    padding: espacio.lg,
    gap: espacio.md,
    backgroundColor: colores.superficie,
  },
  fila: {
    gap: 2,
  },
  etiqueta: {
    fontSize: tipografia.mini,
    fontWeight: "700",
    color: colores.textoSecundario,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  valor: {
    fontSize: tipografia.cuerpo,
    color: colores.texto,
  },
});
