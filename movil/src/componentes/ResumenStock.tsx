import { StyleSheet, Text, View } from "react-native";

import { colores, espacio, radio, tipografia } from "@/constantes/tema";
import type { Producto } from "@/tipos/inventario";

import { InsigniaEstado } from "./InsigniaEstado";

interface Props {
  producto: Producto;
}

/** Existencias del producto seleccionado (stock actual frente a stock mínimo). */
export function ResumenStock({ producto }: Props) {
  return (
    <View style={[estilos.caja, producto.inventario_bajo && estilos.cajaBaja]}>
      <View style={estilos.columna}>
        <Text style={estilos.etiqueta}>Stock actual</Text>
        <Text style={[estilos.valor, producto.inventario_bajo && estilos.valorBajo]}>
          {producto.stock_actual}
        </Text>
      </View>
      <View style={estilos.columna}>
        <Text style={estilos.etiqueta}>Stock mínimo</Text>
        <Text style={estilos.valor}>{producto.stock_minimo}</Text>
      </View>
      <View style={estilos.columnaEstado}>
        <Text style={estilos.etiqueta}>Proveedor</Text>
        <Text style={estilos.proveedor} numberOfLines={2}>
          {producto.proveedor}
        </Text>
        {producto.inventario_bajo ? <InsigniaEstado estado="Inventario bajo" /> : null}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: {
    flexDirection: "row",
    gap: espacio.md,
    backgroundColor: colores.primarioClaro,
    borderRadius: radio.md,
    padding: espacio.md,
  },
  cajaBaja: {
    backgroundColor: colores.avisoFondo,
  },
  columna: {
    width: 84,
    gap: 2,
  },
  columnaEstado: {
    flex: 1,
    gap: 4,
  },
  etiqueta: {
    fontSize: tipografia.mini,
    fontWeight: "700",
    color: colores.textoSecundario,
    textTransform: "uppercase",
  },
  valor: {
    fontSize: tipografia.titulo,
    fontWeight: "700",
    color: colores.texto,
  },
  valorBajo: {
    color: colores.aviso,
  },
  proveedor: {
    fontSize: tipografia.pequeno,
    color: colores.texto,
  },
});
