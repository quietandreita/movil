import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";

import { ErrorApi, mensajeDeError } from "@/api/cliente";
import { consultarProductos, generarSolicitudReposicion } from "@/api/inventario";
import { Boton } from "@/componentes/Boton";
import { CampoTexto } from "@/componentes/CampoTexto";
import { EstadoVacio } from "@/componentes/EstadoVacio";
import { InsigniaEstado } from "@/componentes/InsigniaEstado";
import { Mensaje } from "@/componentes/Mensaje";
import { Pantalla } from "@/componentes/Pantalla";
import { ResumenStock } from "@/componentes/ResumenStock";
import { Selector } from "@/componentes/Selector";
import { colores, espacio, tipografia } from "@/constantes/tema";
import { useConsulta } from "@/hooks/useConsulta";
import { formatoFechaLarga, hoyISO } from "@/utilidades/fechas";
import { hayErrores, validarReposicion, type ErroresFormulario } from "@/utilidades/validaciones";

/** CU-12 Generar Solicitud de Reposición (interfaz 6.2.12, ALG-11).
 *  Acepta ?id_producto= para llegar con el producto ya elegido (desde alertas o consulta). */

// Permite generar una solicitud para un producto con inventario bajo
export function PantallaSolicitudReposicion() {
  const router = useRouter();
  const { id_producto: idParametro } = useLocalSearchParams<{ id_producto?: string }>();
  const productos = useConsulta(() => consultarProductos(), []);

  const [idProducto, setIdProducto] = useState<number | null>(null);
  const [cantidad, setCantidad] = useState("");
  const [errores, setErrores] = useState<ErroresFormulario>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  // ALG-11: solo se puede solicitar reposición de productos en su mínimo o por debajo
  const disponibles = (productos.datos ?? []).filter((producto) => producto.inventario_bajo);
  const seleccionado = disponibles.find((producto) => producto.id_producto === idProducto);

  // Selecciona el producto recibido mediante la ruta
  useEffect(() => {
    const id = Number(idParametro);
    if (Number.isInteger(id) && id > 0) {
      setIdProducto(id);
    }
  }, [idParametro]);

  const parametroSinInventarioBajo =
    idProducto !== null && productos.datos !== null && !seleccionado;

  // Valida los datos y genera la solicitud
  async function generar() {
    setErrorGeneral(null);
    const erroresLocales = validarReposicion(seleccionado ? idProducto : null, cantidad);
    setErrores(erroresLocales);
    if (hayErrores(erroresLocales) || !seleccionado) {
      return;
    }

    setGuardando(true);
    try {
      const { datos: solicitud, mensaje } = await generarSolicitudReposicion({
        id_producto: seleccionado.id_producto,
        id_proveedor: seleccionado.id_proveedor, // el proveedor asociado al producto
        cantidad: Number(cantidad),
      });
      Alert.alert(
        mensaje ?? "Solicitud generada",
        `Folio ${solicitud.id_solicitud}: ${solicitud.cantidad} de ${solicitud.producto} a ${solicitud.proveedor}. Estado: ${solicitud.estado}.`,
        [
          {
            text: "Nueva solicitud",
            onPress: () => {
              setIdProducto(null);
              setCantidad("");
            },
          },
          { text: "Volver", onPress: () => router.back() },
        ],
      );
    } catch (error) {
      if (error instanceof ErrorApi && error.detalles) {
        setErrores(error.detalles);
      }
      setErrorGeneral(mensajeDeError(error));
      productos.recargar();
    } finally {
      setGuardando(false);
    }
  }

  // Muestra un aviso cuando no existen productos disponibles
  if (productos.datos && disponibles.length === 0) {
    return (
      <Pantalla>
        <EstadoVacio
          titulo="No hay productos con inventario bajo"
          texto="Solo se puede solicitar reposición cuando el stock actual es igual o menor al stock mínimo."
        />
        <Boton titulo="Volver" variante="secundario" onPress={() => router.back()} />
      </Pantalla>
    );
  }

  return (
    <Pantalla>
      {productos.error ? (
        <View style={estilos.bloque}>
          <Mensaje tipo="error" texto={productos.error} />
          <Boton titulo="Reintentar" variante="secundario" onPress={productos.recargar} />
        </View>
      ) : null}

      {parametroSinInventarioBajo ? (
        <Mensaje
          tipo="aviso"
          texto="Ese producto ya no tiene inventario bajo. Selecciona uno de la lista."
        />
      ) : null}

      <Selector
        etiqueta="Producto"
        placeholder="Selecciona un producto con inventario bajo"
        opciones={disponibles.map((producto) => ({
          valor: producto.id_producto,
          titulo: producto.nombre,
          subtitulo: `Stock ${producto.stock_actual} (mín. ${producto.stock_minimo})`,
        }))}
        valor={seleccionado ? idProducto : null}
        onCambiar={(valor) => {
          setIdProducto(valor);
          setErrores((actuales) => ({ ...actuales, id_producto: "" }));
        }}
        cargando={productos.cargando && !productos.datos}
        deshabilitado={guardando}
        error={errores.id_producto || undefined}
        buscable
      />

      {seleccionado ? <ResumenStock producto={seleccionado} /> : null}

      <Selector
        etiqueta="Proveedor"
        placeholder="Se asigna según el producto"
        opciones={
          seleccionado ? [{ valor: seleccionado.id_proveedor, titulo: seleccionado.proveedor }] : []
        }
        valor={seleccionado?.id_proveedor ?? null}
        onCambiar={() => undefined}
        deshabilitado
        error={errores.id_proveedor || undefined}
      />

      <CampoTexto
        etiqueta="Cantidad solicitada"
        value={cantidad}
        onChangeText={(texto) => {
          setCantidad(texto.replace(/\D/g, ""));
          setErrores((actuales) => ({ ...actuales, cantidad: "" }));
        }}
        placeholder="0"
        keyboardType="number-pad"
        maxLength={6}
        editable={!guardando}
        error={errores.cantidad || undefined}
      />

      <View style={estilos.datos}>
        <View style={estilos.dato}>
          <Text style={estilos.etiqueta}>Fecha</Text>
          <Text style={estilos.valor}>{formatoFechaLarga(hoyISO())}</Text>
        </View>
        <View style={estilos.dato}>
          <Text style={estilos.etiqueta}>Estado</Text>
          <InsigniaEstado estado="Pendiente" />
        </View>
      </View>

      <Mensaje tipo="error" texto={errorGeneral} />

      <View style={estilos.botones}>
        <Boton titulo="Generar solicitud" onPress={generar} cargando={guardando} />
        <Boton titulo="Cancelar" variante="secundario" onPress={() => router.back()} deshabilitado={guardando} />
      </View>
    </Pantalla>
  );
}


// Define los estilos utilizados en la pantalla
const estilos = StyleSheet.create({
  bloque: {
    gap: espacio.sm,
  },
  datos: {
    flexDirection: "row",
    gap: espacio.lg,
  },
  dato: {
    gap: 4,
  },
  etiqueta: {
    fontSize: tipografia.pequeno,
    fontWeight: "600",
    color: colores.texto,
  },
  valor: {
    fontSize: tipografia.cuerpo,
    color: colores.texto,
  },
  botones: {
    gap: espacio.md,
    marginTop: espacio.sm,
  },
});