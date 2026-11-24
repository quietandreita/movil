import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";

import { Boton } from "@/componentes/Boton";
import { Pantalla } from "@/componentes/Pantalla";
import { TarjetaModulo } from "@/componentes/TarjetaModulo";
import { colores, espacio, radio, tipografia } from "@/constantes/tema";
import { useAuth } from "@/contexto/AuthContext";
import { INFO_MODULOS, ORDEN_MODULOS } from "@/utilidades/modulos";


// Muestra el menú principal según los módulos disponibles para el usuario
export function PantallaMenu() {
  const router = useRouter();
  const { usuario, tieneModulo, cerrarSesion } = useAuth();
  const [cerrando, setCerrando] = useState(false);

  // Evita mostrar el menú cuando no existe un usuario autenticado
  if (!usuario) {
    return null;
  }

  // Solo se muestran los módulos autorizados para el rol del usuario autenticado
  const modulosVisibles = ORDEN_MODULOS.filter((modulo) => tieneModulo(modulo));

  // Solicita confirmación antes de cerrar la sesión
  function confirmarCierre() {
    Alert.alert("Cerrar sesión", "¿Deseas cerrar tu sesión?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Cerrar sesión",
        style: "destructive",
        onPress: async () => {
          setCerrando(true);
          // Al quedar sin usuario, la navegación regresa sola al Login
          await cerrarSesion();
        },
      },
    ]);
  }

  return (
    <Pantalla>
      <View style={estilos.bienvenida}>
        <Text style={estilos.saludo}>Hola, {usuario.nombre}</Text>
        <View style={estilos.insignia}>
          <Text style={estilos.textoInsignia}>{usuario.rol}</Text>
        </View>
      </View>

      <Text style={estilos.seccion}>Módulos disponibles</Text>

      {modulosVisibles.map((modulo) => {
        const info = INFO_MODULOS[modulo];
        return (
          <TarjetaModulo
            key={modulo}
            titulo={info.titulo}
            descripcion={info.descripcion}
            onPress={() => router.push(info.ruta)}
          />
        );
      })}

      <View style={estilos.pie}>
        <Boton
          titulo="Cerrar sesión"
          variante="secundario"
          onPress={confirmarCierre}
          cargando={cerrando}
        />
      </View>
    </Pantalla>
  );
}


// Define los estilos utilizados en la pantalla
const estilos = StyleSheet.create({
  bienvenida: {
    backgroundColor: colores.primario,
    borderRadius: radio.lg,
    padding: espacio.xl,
    gap: espacio.sm,
    alignItems: "flex-start",
  },
  saludo: {
    fontSize: tipografia.titulo,
    fontWeight: "700",
    color: colores.blanco,
  },
  insignia: {
    backgroundColor: colores.primarioOscuro,
    borderRadius: radio.sm,
    paddingHorizontal: espacio.md,
    paddingVertical: espacio.xs,
  },
  textoInsignia: {
    color: colores.blanco,
    fontSize: tipografia.pequeno,
    fontWeight: "600",
  },
  seccion: {
    marginTop: espacio.sm,
    fontSize: tipografia.pequeno,
    fontWeight: "700",
    color: colores.textoSecundario,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  pie: {
    marginTop: "auto",
    paddingTop: espacio.xl,
  },
});