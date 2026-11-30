import { useRouter } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { listarAlertasInventario } from "@/api/notificaciones";
import { Boton } from "@/componentes/Boton";
import { Cargando } from "@/componentes/Cargando";
import { EstadoVacio } from "@/componentes/EstadoVacio";
import { Mensaje } from "@/componentes/Mensaje";
import { Pantalla } from "@/componentes/Pantalla";
import { TarjetaAlerta } from "@/componentes/TarjetaAlerta";
import { colores, espacio, tipografia } from "@/constantes/tema";
import { useConsulta } from "@/hooks/useConsulta";


/** HU-22 Alertas de inventario bajo (interfaz 6.2.14). Solo para la propietaria. */

// Muestra el historial de alertas relacionadas con el inventario
export function PantallaAlertasInventario() {
  const router = useRouter();
  const { datos: alertas, cargando, error, recargar } = useConsulta(listarAlertasInventario, []);

  // Cuenta las alertas de productos que continúan con inventario bajo
  const activas = (alertas ?? []).filter((alerta) => alerta.sigue_bajo).length;

  return (
    <Pantalla>
      {alertas && !cargando ? (
        <Mensaje
          tipo={activas > 0 ? "aviso" : "exito"}
          texto={
            activas > 0
              ? `${activas} ${activas === 1 ? "alerta requiere" : "alertas requieren"} reposición.`
              : "Ningún producto está en su stock mínimo en este momento."
          }
        />
      ) : null}

      <Text style={estilos.subtitulo}>Historial de alertas</Text>

      {cargando ? (
        <Cargando texto="Consultando alertas..." />
      ) : error ? (
        <View style={estilos.bloque}>
          <Mensaje tipo="error" texto={error} />
          <Boton titulo="Reintentar" variante="secundario" onPress={recargar} />
        </View>
      ) : !alertas || alertas.length === 0 ? (
        <EstadoVacio
          titulo="No hay alertas"
          texto="Aquí aparecerán los productos que alcancen su stock mínimo."
        />
      ) : (
        alertas.map((alerta) => (
          <TarjetaAlerta
            key={alerta.id_notificacion}
            alerta={alerta}
            onGenerarSolicitud={() =>
              router.push(`/inventario/reposicion?id_producto=${alerta.id_producto}`)
            }
          />
        ))
      )}
    </Pantalla>
  );
}


// Define los estilos utilizados en la pantalla
const estilos = StyleSheet.create({
  subtitulo: {
    marginTop: espacio.sm,
    fontSize: tipografia.pequeno,
    fontWeight: "700",
    color: colores.textoSecundario,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  bloque: {
    gap: espacio.sm,
  },
});