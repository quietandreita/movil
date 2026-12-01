import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { listarUsuarios } from "@/api/usuarios";
import { Boton } from "@/componentes/Boton";
import { CampoTexto } from "@/componentes/CampoTexto";
import { Cargando } from "@/componentes/Cargando";
import { EstadoVacio } from "@/componentes/EstadoVacio";
import { Mensaje } from "@/componentes/Mensaje";
import { Pantalla } from "@/componentes/Pantalla";
import { TarjetaUsuario } from "@/componentes/TarjetaUsuario";
import { colores, espacio, tipografia } from "@/constantes/tema";
import { useConsulta } from "@/hooks/useConsulta";

/** Lista de cuentas del personal (solo la propietaria). Las inactivas aparecen al final. */
export function PantallaUsuarios() {
  const router = useRouter();
  const [busqueda, setBusqueda] = useState("");
  const [aplicada, setAplicada] = useState("");

  const { datos: usuarios, cargando, error, recargar } = useConsulta(
    () => listarUsuarios(aplicada),
    [aplicada],
  );

  const activos = (usuarios ?? []).filter((usuario) => usuario.estatus).length;

  return (
    <Pantalla>
      <Boton titulo="Registrar usuario" onPress={() => router.push("/usuarios/registrar")} />

      <CampoTexto
        etiqueta="Buscar usuario"
        value={busqueda}
        onChangeText={setBusqueda}
        placeholder="Nombre, apellido o correo"
        autoCapitalize="none"
        returnKeyType="search"
        maxLength={100}
        onSubmitEditing={() => setAplicada(busqueda)}
      />
      <Boton titulo="Buscar" variante="secundario" onPress={() => setAplicada(busqueda)} cargando={cargando} />

      <View style={estilos.resumen}>
        <Text style={estilos.subtitulo}>
          Usuarios{usuarios && !cargando ? ` (${usuarios.length})` : ""}
        </Text>
        {usuarios && !cargando ? <Text style={estilos.activos}>{activos} activos</Text> : null}
      </View>

      {cargando ? (
        <Cargando texto="Consultando usuarios..." />
      ) : error ? (
        <View style={estilos.bloque}>
          <Mensaje tipo="error" texto={error} />
          <Boton titulo="Reintentar" variante="secundario" onPress={recargar} />
        </View>
      ) : !usuarios || usuarios.length === 0 ? (
        <EstadoVacio titulo="No se encontraron usuarios" texto="Prueba con otro nombre o correo." />
      ) : (
        usuarios.map((usuario) => (
          <TarjetaUsuario
            key={usuario.id_usuario}
            usuario={usuario}
            onPress={() => router.push(`/usuarios/${usuario.id_usuario}`)}
          />
        ))
      )}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  resumen: {
    marginTop: espacio.sm,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  subtitulo: {
    fontSize: tipografia.pequeno,
    fontWeight: "700",
    color: colores.textoSecundario,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  activos: {
    fontSize: tipografia.pequeno,
    fontWeight: "600",
    color: colores.exito,
  },
  bloque: {
    gap: espacio.sm,
  },
});
