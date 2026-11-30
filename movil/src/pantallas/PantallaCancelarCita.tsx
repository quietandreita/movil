import { useState } from "react";
import { Alert, StyleSheet, View } from "react-native";

import { cancelarCita } from "@/api/citas";
import { mensajeDeError } from "@/api/cliente";
import { Boton } from "@/componentes/Boton";
import { BuscadorCitas } from "@/componentes/BuscadorCitas";
import { CampoTexto } from "@/componentes/CampoTexto";
import { Mensaje } from "@/componentes/Mensaje";
import { Pantalla } from "@/componentes/Pantalla";
import { ResumenCita } from "@/componentes/ResumenCita";
import { espacio } from "@/constantes/tema";
import type { Cita } from "@/tipos/citas";
import { formatoFechaLarga } from "@/utilidades/fechas";
import { MAX_MOTIVO } from "@/utilidades/validaciones";


/** CU-04 Cancelar Cita (interfaz 6.2.4). La cita no se elimina: cambia a estado Cancelada. */

// Permite seleccionar y cancelar una cita
export function PantallaCancelarCita() {
  const [cita, setCita] = useState<Cita | null>(null);
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [cancelando, setCancelando] = useState(false);

  // Guarda la cita seleccionada y limpia los valores anteriores
  function seleccionar(citaElegida: Cita) {
    setCita(citaElegida);
    setMotivo("");
    setError(null);
    setExito(null);
  }

  // Realiza la cancelación de la cita seleccionada
  async function ejecutarCancelacion(citaACancelar: Cita) {
    setCancelando(true);
    setError(null);
    try {
      const { mensaje } = await cancelarCita(citaACancelar.id_cita, motivo.trim() || null);
      setCita(null);
      setExito(`${mensaje ?? "Cita cancelada correctamente."} Folio ${citaACancelar.id_cita}.`);
    } catch (causa) {
      setError(mensajeDeError(causa));
    } finally {
      setCancelando(false);
    }
  }

  // Solicita confirmación antes de cancelar la cita
  function confirmar() {
    if (!cita) {
      return;
    }
    Alert.alert(
      "Confirmar cancelación",
      `¿Cancelar la cita de ${cita.cliente} del ${formatoFechaLarga(cita.fecha)} a las ${cita.hora} h?`,
      [
        { text: "No", style: "cancel" },
        { text: "Sí, cancelar", style: "destructive", onPress: () => ejecutarCancelacion(cita) },
      ],
    );
  }

  // Muestra el buscador cuando no hay una cita seleccionada
  if (!cita) {
    return (
      <Pantalla>
        <Mensaje tipo="exito" texto={exito} />
        <BuscadorCitas estado="Programada" onSeleccionar={seleccionar} />
      </Pantalla>
    );
  }

  return (
    <Pantalla>
      <ResumenCita cita={cita} />

      <CampoTexto
        etiqueta="Motivo de cancelación (opcional)"
        value={motivo}
        onChangeText={setMotivo}
        placeholder="Describe el motivo"
        multiline
        maxLength={MAX_MOTIVO}
        editable={!cancelando}
      />

      <Mensaje
        tipo="aviso"
        texto="La cita no se eliminará: su estado cambiará a Cancelada y el horario quedará libre."
      />
      <Mensaje tipo="error" texto={error} />

      <View style={estilos.botones}>
        <Boton titulo="Confirmar cancelación" variante="peligro" onPress={confirmar} cargando={cancelando} />
        <Boton titulo="Volver" variante="secundario" onPress={() => setCita(null)} deshabilitado={cancelando} />
      </View>
    </Pantalla>
  );
}


// Define los estilos utilizados en la pantalla
const estilos = StyleSheet.create({
  botones: {
    gap: espacio.md,
    marginTop: espacio.sm,
  },
});