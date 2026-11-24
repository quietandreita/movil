import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Alert, StyleSheet, View } from "react-native";

import { completarCita, obtenerCita } from "@/api/citas";
import { mensajeDeError } from "@/api/cliente";
import { Boton } from "@/componentes/Boton";
import { Cargando } from "@/componentes/Cargando";
import { Mensaje } from "@/componentes/Mensaje";
import { Pantalla } from "@/componentes/Pantalla";
import { ResumenCita } from "@/componentes/ResumenCita";
import { espacio } from "@/constantes/tema";
import { useAuth } from "@/contexto/AuthContext";
import { useConsulta } from "@/hooks/useConsulta";
import type { Cita } from "@/tipos/citas";
import { hoyISO } from "@/utilidades/fechas";


/** La propietaria y la asistente pueden completar cualquier cita; la estilista, solo las suyas. */
function puedeCompletar(cita: Cita, idUsuario: number, rol: string): boolean {
  const esPropia = rol !== "Estilista" || cita.id_estilista === idUsuario;
  return cita.estado === "Programada" && cita.fecha <= hoyISO() && esPropia;
}


/** Detalle de una cita seleccionada en la agenda, con la opción de marcarla como completada. */

// Muestra el detalle de una cita y permite marcarla como completada
export function PantallaDetalleCita() {
  const { usuario } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();
  const idCita = Number(id);
  const idValido = Number.isInteger(idCita) && idCita > 0;

  const [completando, setCompletando] = useState(false);
  const [exito, setExito] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  // Consulta los datos de la cita seleccionada
  const { datos: cita, cargando, error, recargar } = useConsulta(
    () => (idValido ? obtenerCita(idCita) : Promise.reject(new Error("Folio inválido"))),
    [idCita],
  );

  // Marca la cita seleccionada como completada
  async function ejecutarCompletar(citaActual: Cita) {
    setCompletando(true);
    setErrorAccion(null);
    try {
      const { mensaje } = await completarCita(citaActual.id_cita);
      setExito(mensaje ?? "Cita marcada como completada.");
      recargar();
    } catch (causa) {
      setErrorAccion(mensajeDeError(causa));
    } finally {
      setCompletando(false);
    }
  }

  // Solicita confirmación antes de completar la cita
  function confirmarCompletar(citaActual: Cita) {
    Alert.alert(
      "Marcar como completada",
      `¿Confirmas que se realizó el servicio de ${citaActual.cliente} a las ${citaActual.hora} h?`,
      [
        { text: "No", style: "cancel" },
        { text: "Sí, completar", onPress: () => ejecutarCompletar(citaActual) },
      ],
    );
  }

  return (
    <Pantalla>
      <Mensaje tipo="exito" texto={exito} />
      <Mensaje tipo="error" texto={errorAccion} />

      {!idValido ? (
        <Mensaje tipo="error" texto="El folio de la cita no es válido." />
      ) : cargando && !cita ? (
        <Cargando texto="Cargando cita..." />
      ) : error ? (
        <View style={estilos.bloque}>
          <Mensaje tipo="error" texto={error} />
          <Boton titulo="Reintentar" variante="secundario" onPress={recargar} />
        </View>
      ) : cita ? (
        <View style={estilos.bloque}>
          <ResumenCita cita={cita} />
          {usuario && puedeCompletar(cita, usuario.id_usuario, usuario.rol) ? (
            <Boton
              titulo="Marcar como completada"
              onPress={() => confirmarCompletar(cita)}
              cargando={completando}
            />
          ) : null}
        </View>
      ) : null}
    </Pantalla>
  );
}


// Define los estilos utilizados en la pantalla
const estilos = StyleSheet.create({
  bloque: {
    gap: espacio.md,
  },
});