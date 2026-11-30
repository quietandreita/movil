import { useRouter } from "expo-router";
import { StyleSheet, Text } from "react-native";

import { Pantalla } from "@/componentes/Pantalla";
import { TarjetaModulo } from "@/componentes/TarjetaModulo";
import { colores, tipografia } from "@/constantes/tema";


// Define las opciones disponibles para gestionar citas
const OPCIONES = [
  { titulo: "Registrar cita", descripcion: "Programar una nueva cita", ruta: "/citas/registrar" },
  { titulo: "Modificar cita", descripcion: "Cambiar servicio, fecha, hora u observaciones", ruta: "/citas/modificar" },
  { titulo: "Cancelar cita", descripcion: "Cancelar sin eliminar el registro", ruta: "/citas/cancelar" },
];


// Muestra las opciones disponibles del módulo de citas
export function PantallaCitas() {
  const router = useRouter();

  return (
    <Pantalla>
      <Text style={estilos.texto}>Selecciona la operación que deseas realizar.</Text>
      {OPCIONES.map((opcion) => (
        <TarjetaModulo
          key={opcion.ruta}
          titulo={opcion.titulo}
          descripcion={opcion.descripcion}
          onPress={() => router.push(opcion.ruta)}
        />
      ))}
    </Pantalla>
  );
}


// Define los estilos utilizados en la pantalla
const estilos = StyleSheet.create({
  texto: {
    fontSize: tipografia.cuerpo,
    color: colores.textoSecundario,
  },
});