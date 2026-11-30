import { useRouter } from "expo-router";
import { StyleSheet, Text } from "react-native";

import { Pantalla } from "@/componentes/Pantalla";
import { TarjetaModulo } from "@/componentes/TarjetaModulo";
import { colores, tipografia } from "@/constantes/tema";


// Define las opciones disponibles para gestionar el inventario
const OPCIONES = [
  { titulo: "Registrar producto", descripcion: "Dar de alta un producto con su proveedor", ruta: "/inventario/registrar-producto" },
  { titulo: "Actualizar inventario", descripcion: "Registrar entradas y salidas de productos", ruta: "/inventario/movimiento" },
  { titulo: "Consultar inventario", descripcion: "Buscar productos, precios y existencias", ruta: "/inventario/consultar" },
  { titulo: "Solicitud de reposición", descripcion: "Pedir productos con inventario bajo al proveedor", ruta: "/inventario/reposicion" },
];


// Muestra las opciones disponibles del módulo de inventario
export function PantallaInventario() {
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