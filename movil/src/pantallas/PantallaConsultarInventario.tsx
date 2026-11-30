import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { consultarProductos, listarProveedores } from "@/api/inventario";
import { Boton } from "@/componentes/Boton";
import { CampoTexto } from "@/componentes/CampoTexto";
import { Cargando } from "@/componentes/Cargando";
import { EstadoVacio } from "@/componentes/EstadoVacio";
import { Mensaje } from "@/componentes/Mensaje";
import { Pantalla } from "@/componentes/Pantalla";
import { Selector } from "@/componentes/Selector";
import { TarjetaProducto } from "@/componentes/TarjetaProducto";
import { colores, espacio, tipografia } from "@/constantes/tema";
import { useConsulta } from "@/hooks/useConsulta";


// Representa la opción para consultar todos los proveedores
const TODOS_LOS_PROVEEDORES = 0;


// Define los filtros disponibles para consultar productos
interface Filtros {
  nombre: string;
  idProveedor: number;
}


/** CU-11 Consultar Inventario (interfaz 6.2.11) */

// Permite consultar el inventario utilizando filtros
export function PantallaConsultarInventario() {
  const router = useRouter();
  const proveedores = useConsulta(listarProveedores, []);

  const [filtros, setFiltros] = useState<Filtros>({ nombre: "", idProveedor: TODOS_LOS_PROVEEDORES });
  // Los filtros se aplican al presionar Buscar; al volver a la pantalla la lista se actualiza
  const [aplicados, setAplicados] = useState<Filtros>({ ...filtros });

  // Consulta los productos utilizando los filtros aplicados
  const { datos: productos, cargando, error, recargar } = useConsulta(
    () => consultarProductos(aplicados.nombre, aplicados.idProveedor),
    [aplicados],
  );

  // Cuenta los productos que tienen inventario bajo
  const conInventarioBajo = (productos ?? []).filter((producto) => producto.inventario_bajo).length;

  return (
    <Pantalla>
      <CampoTexto
        etiqueta="Buscar producto"
        value={filtros.nombre}
        onChangeText={(texto) => setFiltros((actuales) => ({ ...actuales, nombre: texto }))}
        placeholder="Nombre del producto"
        returnKeyType="search"
        maxLength={100}
        onSubmitEditing={() => setAplicados({ ...filtros })}
      />

      <Selector
        etiqueta="Proveedor"
        placeholder="Todos los proveedores"
        opciones={[
          { valor: TODOS_LOS_PROVEEDORES, titulo: "Todos los proveedores" },
          ...(proveedores.datos ?? []).map((proveedor) => ({
            valor: proveedor.id_proveedor,
            titulo: proveedor.nombre,
          })),
        ]}
        valor={filtros.idProveedor}
        onCambiar={(valor) => {
          const nuevos = { ...filtros, idProveedor: valor };
          setFiltros(nuevos);
          setAplicados(nuevos);
        }}
        cargando={proveedores.cargando && !proveedores.datos}
      />

      <Boton titulo="Buscar" onPress={() => setAplicados({ ...filtros })} cargando={cargando} />

      <View style={estilos.resumen}>
        <Text style={estilos.subtitulo}>
          Productos{productos && !cargando ? ` (${productos.length})` : ""}
        </Text>
        {productos && !cargando && conInventarioBajo > 0 ? (
          <Text style={estilos.bajos}>
            {conInventarioBajo} con inventario bajo
          </Text>
        ) : null}
      </View>

      {cargando ? (
        <Cargando texto="Consultando inventario..." />
      ) : error ? (
        <View style={estilos.bloque}>
          <Mensaje tipo="error" texto={error} />
          <Boton titulo="Reintentar" variante="secundario" onPress={recargar} />
        </View>
      ) : !productos || productos.length === 0 ? (
        <EstadoVacio titulo="No se encontraron productos" texto="Prueba con otro nombre o proveedor." />
      ) : (
        productos.map((producto) => (
          <TarjetaProducto
            key={producto.id_producto}
            producto={producto}
            onSolicitarReposicion={() =>
              router.push(`/inventario/reposicion?id_producto=${producto.id_producto}`)
            }
          />
        ))
      )}
    </Pantalla>
  );
}


// Define los estilos utilizados en la pantalla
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
  bajos: {
    fontSize: tipografia.pequeno,
    fontWeight: "700",
    color: colores.aviso,
  },
  bloque: {
    gap: espacio.sm,
  },
});