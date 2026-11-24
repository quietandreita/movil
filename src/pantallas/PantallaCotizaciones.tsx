import { useRouter } from "expo-router";
import { StyleSheet, Text } from "react-native";

import { Pantalla } from "@/componentes/Pantalla";
import { TarjetaModulo } from "@/componentes/TarjetaModulo";
import { colores, tipografia } from "@/constantes/tema";


// Define las opciones disponibles para gestionar cotizaciones
const OPCIONES = [
  { titulo: "Generar cotización", descripcion: "Calcular el costo de uno o varios servicios", ruta: "/cotizaciones/generar" },
  { titulo: "Modificar cotización", descripcion: "Cambiar servicios y cantidades de una cotización", ruta: "/cotizaciones/modificar" },
  { titulo: "Historial de cotizaciones", descripcion: "Buscar por clienta, folio o rango de fechas", ruta: "/cotizaciones/historial" },
];


// Muestra las opciones disponibles del módulo de cotizaciones
export function PantallaCotizaciones() {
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