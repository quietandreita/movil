import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { obtenerAgenda } from "@/api/agenda";
import { listarEstilistas } from "@/api/catalogos";
import { Boton } from "@/componentes/Boton";
import { Calendario } from "@/componentes/Calendario";
import { Cargando } from "@/componentes/Cargando";
import { EstadoVacio } from "@/componentes/EstadoVacio";
import { Mensaje } from "@/componentes/Mensaje";
import { Pantalla } from "@/componentes/Pantalla";
import { Selector } from "@/componentes/Selector";
import { TarjetaCita } from "@/componentes/TarjetaCita";
import { colores, espacio, tipografia } from "@/constantes/tema";
import { useAuth } from "@/contexto/AuthContext";
import { useConsulta } from "@/hooks/useConsulta";
import { formatoFechaLarga, hoyISO } from "@/utilidades/fechas";


// Representa la opción para mostrar todas las estilistas
const TODAS_LAS_ESTILISTAS = 0;


/** CU-05 Consultar Agenda (interfaz 6.2.5). Inicia en la fecha actual.
 *  La estilista ve solo sus citas; propietaria y asistente pueden filtrar por estilista. */

// Muestra y permite consultar las citas de la agenda
export function PantallaAgenda() {
  const router = useRouter();
  const { usuario } = useAuth();
  const esEstilista = usuario?.rol === "Estilista";

  const [fecha, setFecha] = useState(hoyISO);
  const [idEstilista, setIdEstilista] = useState(TODAS_LAS_ESTILISTAS);

  // Consulta las estilistas cuando el usuario puede utilizar el filtro
  const estilistas = useConsulta(
    () => (esEstilista ? Promise.resolve([]) : listarEstilistas()),
    [esEstilista],
  );

  // Consulta las citas de la fecha y estilista seleccionadas
  const { datos: citas, cargando, error, recargar } = useConsulta(
    () => obtenerAgenda(fecha, esEstilista ? null : idEstilista),
    [fecha, idEstilista, esEstilista],
  );

  return (
    <Pantalla>
      <Calendario seleccion={fecha} onSeleccionar={setFecha} />

      {esEstilista ? (
        <Mensaje tipo="info" texto="Se muestran solo las citas que tú atiendes." />
      ) : (
        <Selector
          etiqueta="Estilista"
          placeholder="Todas las estilistas"
          opciones={[
            { valor: TODAS_LAS_ESTILISTAS, titulo: "Todas las estilistas" },
            ...(estilistas.datos ?? []).map((estilista) => ({
              valor: estilista.id_usuario,
              titulo: estilista.nombre,
            })),
          ]}
          valor={idEstilista}
          onCambiar={setIdEstilista}
          cargando={estilistas.cargando && !estilistas.datos}
        />
      )}

      <View style={estilos.encabezadoLista}>
        <Text style={estilos.titulo}>Citas del {formatoFechaLarga(fecha)}</Text>
        {citas && !cargando ? (
          <Text style={estilos.contador}>
            {citas.length} {citas.length === 1 ? "cita" : "citas"}
          </Text>
        ) : null}
      </View>

      {cargando ? (
        <Cargando texto="Consultando citas..." />
      ) : error ? (
        <View style={estilos.bloque}>
          <Mensaje tipo="error" texto={error} />
          <Boton titulo="Reintentar" variante="secundario" onPress={recargar} />
        </View>
      ) : !citas || citas.length === 0 ? (
        <EstadoVacio
          titulo="No hay citas para esta fecha"
          texto="Selecciona otro día en el calendario."
        />
      ) : (
        citas.map((cita) => (
          <TarjetaCita
            key={cita.id_cita}
            cita={cita}
            onPress={() => router.push(`/agenda/${cita.id_cita}`)}
          />
        ))
      )}
    </Pantalla>
  );
}


// Define los estilos utilizados en la pantalla
const estilos = StyleSheet.create({
  encabezadoLista: {
    marginTop: espacio.sm,
    gap: 2,
  },
  titulo: {
    fontSize: tipografia.subtitulo,
    fontWeight: "700",
    color: colores.texto,
  },
  contador: {
    fontSize: tipografia.pequeno,
    color: colores.textoSecundario,
  },
  bloque: {
    gap: espacio.sm,
  },
});