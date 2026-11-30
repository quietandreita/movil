import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { buscarCitas } from "@/api/citas";
import { mensajeDeError } from "@/api/cliente";
import { colores, espacio, tipografia } from "@/constantes/tema";
import type { Cita, EstadoCita } from "@/tipos/citas";

import { Boton } from "./Boton";
import { CampoTexto } from "./CampoTexto";
import { Cargando } from "./Cargando";
import { EstadoVacio } from "./EstadoVacio";
import { Mensaje } from "./Mensaje";
import { SelectorFechaHora } from "./SelectorFechaHora";
import { TarjetaCita } from "./TarjetaCita";

interface Props {
  onSeleccionar: (cita: Cita) => void;
  /** Solo muestra citas en este estado (por ejemplo, "Programada" para modificar o cancelar) */
  estado?: EstadoCita;
}

/** Búsqueda de citas por folio o nombre de la clienta, con filtro opcional de fecha. */
export function BuscadorCitas({ onSeleccionar, estado }: Props) {
  const [texto, setTexto] = useState("");
  const [fecha, setFecha] = useState<string | null>(null);
  const [resultados, setResultados] = useState<Cita[]>([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const buscar = useCallback(
    async (busqueda: string, fechaFiltro: string | null) => {
      setCargando(true);
      setError(null);
      try {
        setResultados(await buscarCitas({ busqueda: busqueda.trim(), fecha: fechaFiltro, estado }));
      } catch (causa) {
        setError(mensajeDeError(causa));
      } finally {
        setCargando(false);
      }
    },
    [estado],
  );

  // Al entrar se muestran las citas disponibles sin filtros
  useEffect(() => {
    void buscar("", null);
  }, [buscar]);

  return (
    <View style={estilos.contenedor}>
      <CampoTexto
        etiqueta="Buscar cita"
        value={texto}
        onChangeText={setTexto}
        placeholder="Folio o nombre de la clienta"
        returnKeyType="search"
        maxLength={100}
        onSubmitEditing={() => buscar(texto, fecha)}
      />
      <SelectorFechaHora
        etiqueta="Fecha (opcional)"
        modo="date"
        valor={fecha}
        onCambiar={setFecha}
        placeholder="Todas las fechas"
        onLimpiar={() => setFecha(null)}
      />
      <Boton titulo="Buscar" onPress={() => buscar(texto, fecha)} cargando={cargando} />

      <Mensaje tipo="error" texto={error} />

      <Text style={estilos.subtitulo}>Resultados</Text>
      {cargando ? (
        <Cargando texto="Buscando citas..." />
      ) : resultados.length === 0 ? (
        <EstadoVacio
          titulo="No se encontraron citas"
          texto={estado ? `Solo se muestran citas en estado ${estado.toLowerCase()}.` : undefined}
        />
      ) : (
        resultados.map((cita) => (
          <TarjetaCita key={cita.id_cita} cita={cita} mostrarFecha onPress={() => onSeleccionar(cita)} />
        ))
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  contenedor: {
    gap: espacio.md,
  },
  subtitulo: {
    marginTop: espacio.sm,
    fontSize: tipografia.pequeno,
    fontWeight: "700",
    color: colores.textoSecundario,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
});
