import { useRouter } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { Boton } from "@/componentes/Boton";
import { Pantalla } from "@/componentes/Pantalla";
import { colores, espacio, tipografia } from "@/constantes/tema";


// Muestra un mensaje cuando la pantalla solicitada no está disponible
export function PantallaNoEncontrada() {
  const router = useRouter();

  return (
    <Pantalla bordes={["top", "bottom"]}>
      <View style={estilos.centro}>
        <Text style={estilos.titulo}>Pantalla no disponible</Text>
        <Text style={estilos.texto}>La pantalla que buscas no existe o todavía no está disponible.</Text>
        <Boton titulo="Ir al inicio" onPress={() => router.replace("/")} />
      </View>
    </Pantalla>
  );
}


// Define los estilos utilizados en la pantalla
const estilos = StyleSheet.create({
  centro: {
    flex: 1,
    justifyContent: "center",
    gap: espacio.lg,
  },
  titulo: {
    fontSize: tipografia.titulo,
    fontWeight: "700",
    color: colores.texto,
    textAlign: "center",
  },
  texto: {
    fontSize: tipografia.cuerpo,
    color: colores.textoSecundario,
    textAlign: "center",
  },
});