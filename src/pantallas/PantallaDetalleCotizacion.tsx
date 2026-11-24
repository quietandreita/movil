import { useLocalSearchParams, useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";

import { obtenerCotizacion } from "@/api/cotizaciones";
import { Boton } from "@/componentes/Boton";
import { Cargando } from "@/componentes/Cargando";
import { Mensaje } from "@/componentes/Mensaje";
import { Pantalla } from "@/componentes/Pantalla";
import { ResumenCotizacion } from "@/componentes/ResumenCotizacion";
import { espacio } from "@/constantes/tema";
import { useConsulta } from "@/hooks/useConsulta";


/** Detalle completo de una cotización seleccionada en el historial. */

// Muestra la información completa de una cotización
export function PantallaDetalleCotizacion() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const idCotizacion = Number(id);
  const idValido = Number.isInteger(idCotizacion) && idCotizacion > 0;

  // Consulta la cotización mediante su identificador
  const { datos: cotizacion, cargando, error, recargar } = useConsulta(
    () => (idValido ? obtenerCotizacion(idCotizacion) : Promise.reject(new Error("Folio inválido"))),
    [idCotizacion],
  );

  return (
    <Pantalla>
      {!idValido ? (
        <Mensaje tipo="error" texto="El folio de la cotización no es válido." />
      ) : cargando ? (
        <Cargando texto="Cargando cotización..." />
      ) : error ? (
        <View style={estilos.bloque}>
          <Mensaje tipo="error" texto={error} />
          <Boton titulo="Reintentar" variante="secundario" onPress={recargar} />
        </View>
      ) : cotizacion ? (
        <View style={estilos.bloque}>
          <ResumenCotizacion cotizacion={cotizacion} />
          <Boton
            titulo="Modificar cotización"
            variante="secundario"
            onPress={() => router.push(`/cotizaciones/modificar?id=${cotizacion.id_cotizacion}`)}
          />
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