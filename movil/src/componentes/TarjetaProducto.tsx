import { Pressable, StyleSheet, Text, View } from "react-native";

import { colores, espacio, radio, tipografia } from "@/constantes/tema";
import type { Producto } from "@/tipos/inventario";
import { formatoMoneda } from "@/utilidades/formatos";

import { InsigniaEstado } from "./InsigniaEstado";

interface Props {
  producto: Producto;
  /** Si se indica y el producto tiene inventario bajo, aparece el atajo de reposición */
  onSolicitarReposicion?: () => void;
}

/** Renglón de la consulta de inventario: nombre, proveedor, precio, stock actual y mínimo. */
export function TarjetaProducto({ producto, onSolicitarReposicion }: Props) {
  return (
    <View style={[estilos.tarjeta, producto.inventario_bajo && estilos.tarjetaBaja]}>
      <View style={estilos.filaSuperior}>
        <View style={estilos.textos}>
          <Text style={estilos.nombre}>{producto.nombre}</Text>
          <Text style={estilos.secundario}>{producto.proveedor}</Text>
        </View>
        <Text style={estilos.precio}>{formatoMoneda(producto.precio)}</Text>
      </View>

      <View style={estilos.filaInferior}>
        <Text style={estilos.stock}>
          Stock: <Text style={[estilos.numero, producto.inventario_bajo && estilos.numeroBajo]}>{producto.stock_actual}</Text>
          {"   "}Mínimo: <Text style={estilos.numero}>{producto.stock_minimo}</Text>
        </Text>
        {producto.inventario_bajo ? <InsigniaEstado estado="Inventario bajo" /> : null}
      </View>

      {producto.inventario_bajo && onSolicitarReposicion ? (
        <Pressable accessibilityRole="button" onPress={onSolicitarReposicion} hitSlop={6}>
          <Text style={estilos.enlace}>Solicitar reposición ›</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  tarjeta: {
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radio.md,
    padding: espacio.md,
    gap: espacio.sm,
    backgroundColor: colores.superficie,
  },
  tarjetaBaja: {
    borderLeftWidth: 5,
    borderLeftColor: colores.aviso,
  },
  filaSuperior: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: espacio.md,
  },
  textos: {
    flex: 1,
    gap: 2,
  },
  nombre: {
    fontSize: tipografia.cuerpo,
    fontWeight: "600",
    color: colores.texto,
  },
  secundario: {
    fontSize: tipografia.pequeno,
    color: colores.textoSecundario,
  },
  precio: {
    fontSize: tipografia.cuerpo,
    fontWeight: "700",
    color: colores.primario,
  },
  filaInferior: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: espacio.sm,
  },
  stock: {
    fontSize: tipografia.pequeno,
    color: colores.textoSecundario,
  },
  numero: {
    fontWeight: "700",
    color: colores.texto,
  },
  numeroBajo: {
    color: colores.aviso,
  },
  enlace: {
    fontSize: tipografia.pequeno,
    fontWeight: "700",
    color: colores.primario,
  },
});
