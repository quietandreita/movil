import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { buscarCotizaciones } from "@/api/cotizaciones";
import { Boton } from "@/componentes/Boton";
import { CampoTexto } from "@/componentes/CampoTexto";
import { Cargando } from "@/componentes/Cargando";
import { EstadoVacio } from "@/componentes/EstadoVacio";
import { Mensaje } from "@/componentes/Mensaje";
import { Pantalla } from "@/componentes/Pantalla";
import { SelectorFechaHora } from "@/componentes/SelectorFechaHora";
import { TarjetaCotizacion } from "@/componentes/TarjetaCotizacion";
import { colores, espacio, tipografia } from "@/constantes/tema";
import { useConsulta } from "@/hooks/useConsulta";
import type { FiltrosHistorial } from "@/tipos/cotizaciones";
import { hayErrores, validarRangoFechas, type ErroresFormulario } from "@/utilidades/validaciones";


// Define los valores iniciales de los filtros
const SIN_FILTROS: FiltrosHistorial = { busqueda: "", fecha_inicio: null, fecha_fin: null };


/** CU-08 Consultar Historial de Cotizaciones (interfaz 6.2.8) */

// Permite consultar el historial de cotizaciones mediante filtros
export function PantallaHistorialCotizaciones() {
  const router = useRouter();
  const [filtros, setFiltros] = useState<FiltrosHistorial>(SIN_FILTROS);
  // Los filtros se aplican al presionar Buscar; al regresar a la pantalla se recarga la lista
  const [aplicados, setAplicados] = useState<FiltrosHistorial>(SIN_FILTROS);
  const [errores, setErrores] = useState<ErroresFormulario>({});

  // Consulta las cotizaciones utilizando los filtros aplicados
  const { datos: resultados, cargando, error, recargar } = useConsulta(
    () => buscarCotizaciones(aplicados),
    [aplicados],
  );

  // Valida y aplica los filtros de búsqueda
  function buscar() {
    const erroresLocales = validarRangoFechas(filtros.fecha_inicio, filtros.fecha_fin);
    setErrores(erroresLocales);
    if (hayErrores(erroresLocales)) {
      return;
    }
    setAplicados({ ...filtros });
  }

  // Restablece todos los filtros
  function limpiar() {
    setFiltros(SIN_FILTROS);
    setErrores({});
    setAplicados({ ...SIN_FILTROS });
  }

  return (
    <Pantalla>
      <CampoTexto
        etiqueta="Clienta o folio"
        value={filtros.busqueda}
        onChangeText={(texto) => setFiltros((actuales) => ({ ...actuales, busqueda: texto }))}
        placeholder="Nombre de la clienta o número de folio"
        returnKeyType="search"
        maxLength={100}
        onSubmitEditing={buscar}
      />
      <SelectorFechaHora
        etiqueta="Fecha inicial"
        modo="date"
        valor={filtros.fecha_inicio}
        onCambiar={(valor) => setFiltros((actuales) => ({ ...actuales, fecha_inicio: valor }))}
        placeholder="Sin fecha inicial"
        onLimpiar={() => setFiltros((actuales) => ({ ...actuales, fecha_inicio: null }))}
      />
      <SelectorFechaHora
        etiqueta="Fecha final"
        modo="date"
        valor={filtros.fecha_fin}
        onCambiar={(valor) => setFiltros((actuales) => ({ ...actuales, fecha_fin: valor }))}
        placeholder="Sin fecha final"
        onLimpiar={() => setFiltros((actuales) => ({ ...actuales, fecha_fin: null }))}
        error={errores.fecha_fin || undefined}
      />

      <View style={estilos.botones}>
        <View style={estilos.boton}>
          <Boton titulo="Buscar" onPress={buscar} cargando={cargando} />
        </View>
        <View style={estilos.boton}>
          <Boton titulo="Limpiar filtros" variante="secundario" onPress={limpiar} />
        </View>
      </View>

      <Text style={estilos.subtitulo}>
        Resultados{resultados && !cargando ? ` (${resultados.length})` : ""}
      </Text>

      {cargando ? (
        <Cargando texto="Consultando cotizaciones..." />
      ) : error ? (
        <View style={estilos.bloque}>
          <Mensaje tipo="error" texto={error} />
          <Boton titulo="Reintentar" variante="secundario" onPress={recargar} />
        </View>
      ) : !resultados || resultados.length === 0 ? (
        <EstadoVacio titulo="No se encontraron cotizaciones" texto="Prueba con otros filtros." />
      ) : (
        resultados.map((cotizacion) => (
          <TarjetaCotizacion
            key={cotizacion.id_cotizacion}
            cotizacion={cotizacion}
            onPress={() => router.push(`/cotizaciones/${cotizacion.id_cotizacion}`)}
          />
        ))
      )}
    </Pantalla>
  );
}


// Define los estilos utilizados en la pantalla
const estilos = StyleSheet.create({
  botones: {
    flexDirection: "row",
    gap: espacio.md,
  },
  boton: {
    flex: 1,
  },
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