import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { listarClientas } from "@/api/clientas";
import { Boton } from "@/componentes/Boton";
import { CampoTexto } from "@/componentes/CampoTexto";
import { Cargando } from "@/componentes/Cargando";
import { EstadoVacio } from "@/componentes/EstadoVacio";
import { Mensaje } from "@/componentes/Mensaje";
import { Pantalla } from "@/componentes/Pantalla";
import { TarjetaClienta } from "@/componentes/TarjetaClienta";
import { colores, espacio, tipografia } from "@/constantes/tema";
import { useConsulta } from "@/hooks/useConsulta";

/** Lista de clientas con búsqueda; desde aquí se registra o se abre una clienta para editarla. */
export function PantallaClientas() {
  const router = useRouter();
  const [busqueda, setBusqueda] = useState("");
  // La búsqueda se aplica al presionar Buscar; al volver a la pantalla la lista se actualiza sola
  const [aplicada, setAplicada] = useState("");

  const { datos: clientas, cargando, error, recargar } = useConsulta(
    () => listarClientas(aplicada),
    [aplicada],
  );

  return (
    <Pantalla>
      <Boton titulo="Registrar clienta" onPress={() => router.push("/clientas/registrar")} />

      <CampoTexto
        etiqueta="Buscar clienta"
        value={busqueda}
        onChangeText={setBusqueda}
        placeholder="Nombre o teléfono"
        returnKeyType="search"
        maxLength={100}
        onSubmitEditing={() => setAplicada(busqueda)}
      />
      <Boton titulo="Buscar" variante="secundario" onPress={() => setAplicada(busqueda)} cargando={cargando} />

      <Text style={estilos.subtitulo}>
        Clientas{clientas && !cargando ? ` (${clientas.length})` : ""}
      </Text>

      {cargando ? (
        <Cargando texto="Consultando clientas..." />
      ) : error ? (
        <View style={estilos.bloque}>
          <Mensaje tipo="error" texto={error} />
          <Boton titulo="Reintentar" variante="secundario" onPress={recargar} />
        </View>
      ) : !clientas || clientas.length === 0 ? (
        <EstadoVacio
          titulo="No se encontraron clientas"
          texto={aplicada ? "Prueba con otro nombre o teléfono." : "Registra la primera clienta."}
        />
      ) : (
        clientas.map((clienta) => (
          <TarjetaClienta
            key={clienta.id_cliente}
            clienta={clienta}
            onPress={() => router.push(`/clientas/${clienta.id_cliente}`)}
          />
        ))
      )}
    </Pantalla>
  );
}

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
