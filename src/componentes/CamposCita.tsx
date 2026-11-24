import { View, StyleSheet } from "react-native";

import { espacio } from "@/constantes/tema";
import type { Disponibilidad } from "@/hooks/useDisponibilidad";
import type { Estilista, Servicio } from "@/tipos/catalogos";
import type { FormularioCita } from "@/tipos/citas";
import { deFechaISO, hoyISO } from "@/utilidades/fechas";
import { formatoMoneda } from "@/utilidades/formatos";
import { MAX_OBSERVACIONES, type ErroresFormulario } from "@/utilidades/validaciones";

import { CampoTexto } from "./CampoTexto";
import { Mensaje } from "./Mensaje";
import { Selector } from "./Selector";
import { SelectorFechaHora } from "./SelectorFechaHora";

type CampoEditable = "id_servicio" | "id_estilista" | "fecha" | "hora" | "observaciones";

interface Props {
  formulario: FormularioCita;
  onCambiar: <K extends CampoEditable>(campo: K, valor: FormularioCita[K]) => void;
  servicios: Servicio[];
  cargandoServicios: boolean;
  estilistas: Estilista[];
  cargandoEstilistas: boolean;
  disponibilidad: Disponibilidad;
  errores: ErroresFormulario;
  deshabilitado?: boolean;
}

const TIPO_MENSAJE = {
  verificando: "info",
  disponible: "exito",
  ocupado: "error",
  error: "aviso",
} as const;

/** Campos compartidos por Registrar cita y Modificar cita. */
export function CamposCita({
  formulario,
  onCambiar,
  servicios,
  cargandoServicios,
  estilistas,
  cargandoEstilistas,
  disponibilidad,
  errores,
  deshabilitado = false,
}: Props) {
  return (
    <View style={estilos.contenedor}>
      <Selector
        etiqueta="Servicio"
        placeholder="Selecciona un servicio"
        opciones={servicios.map((servicio) => ({
          valor: servicio.id_servicio,
          titulo: servicio.nombre,
          subtitulo: formatoMoneda(servicio.precio_base),
        }))}
        valor={formulario.id_servicio}
        onCambiar={(valor) => onCambiar("id_servicio", valor)}
        cargando={cargandoServicios}
        deshabilitado={deshabilitado}
        error={errores.id_servicio || undefined}
      />

      <Selector
        etiqueta="Estilista que atiende"
        placeholder="Selecciona una estilista"
        opciones={estilistas.map((estilista) => ({
          valor: estilista.id_usuario,
          titulo: estilista.nombre,
        }))}
        valor={formulario.id_estilista}
        onCambiar={(valor) => onCambiar("id_estilista", valor)}
        cargando={cargandoEstilistas}
        deshabilitado={deshabilitado}
        error={errores.id_estilista || undefined}
      />

      <SelectorFechaHora
        etiqueta="Fecha"
        modo="date"
        valor={formulario.fecha}
        onCambiar={(valor) => onCambiar("fecha", valor)}
        fechaMinima={deFechaISO(hoyISO())}
        deshabilitado={deshabilitado}
        error={errores.fecha || undefined}
      />

      <SelectorFechaHora
        etiqueta="Hora"
        modo="time"
        valor={formulario.hora}
        onCambiar={(valor) => onCambiar("hora", valor)}
        deshabilitado={deshabilitado}
        error={errores.hora || undefined}
      />

      {disponibilidad.estado !== "inactivo" ? (
        <Mensaje tipo={TIPO_MENSAJE[disponibilidad.estado]} texto={disponibilidad.mensaje} />
      ) : null}

      <CampoTexto
        etiqueta="Observaciones (opcional)"
        value={formulario.observaciones}
        onChangeText={(texto) => onCambiar("observaciones", texto)}
        placeholder="Indicaciones para la cita"
        multiline
        maxLength={MAX_OBSERVACIONES}
        editable={!deshabilitado}
        error={errores.observaciones || undefined}
      />
    </View>
  );
}

const estilos = StyleSheet.create({
  contenedor: {
    gap: espacio.md,
  },
});
