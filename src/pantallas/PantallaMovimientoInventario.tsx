import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, StyleSheet, View } from "react-native";

import { ErrorApi, mensajeDeError } from "@/api/cliente";
import { consultarProductos, registrarMovimiento } from "@/api/inventario";
import { Boton } from "@/componentes/Boton";
import { CampoTexto } from "@/componentes/CampoTexto";
import { ControlSegmentado } from "@/componentes/ControlSegmentado";
import { Mensaje } from "@/componentes/Mensaje";
import { Pantalla } from "@/componentes/Pantalla";
import { ResumenStock } from "@/componentes/ResumenStock";
import { Selector } from "@/componentes/Selector";
import { espacio } from "@/constantes/tema";
import { useConsulta } from "@/hooks/useConsulta";
import type { FormularioMovimiento, TipoMovimiento } from "@/tipos/inventario";
import {
  MAX_OBSERVACIONES_INVENTARIO,
  hayErrores,
  validarMovimiento,
  type ErroresFormulario,
} from "@/utilidades/validaciones";


// Define los tipos de movimiento disponibles
const TIPOS: readonly TipoMovimiento[] = ["Entrada", "Salida"];


/** CU-10 Actualizar Inventario (interfaz 6.2.10, ALG-09 y ALG-10) */

// Permite registrar entradas y salidas de inventario
export function PantallaMovimientoInventario() {
  const router = useRouter();
  const productos = useConsulta(() => consultarProductos(), []);

  const [formulario, setFormulario] = useState<FormularioMovimiento>({
    id_producto: null,
    tipo_movimiento: "Entrada",
    cantidad: "",
    observaciones: "",
  });
  const [errores, setErrores] = useState<ErroresFormulario>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  // Obtiene el producto seleccionado
  const seleccionado = (productos.datos ?? []).find(
    (producto) => producto.id_producto === formulario.id_producto,
  );

  // Actualiza un campo del formulario
  function cambiar<K extends keyof FormularioMovimiento>(campo: K, valor: FormularioMovimiento[K]) {
    setFormulario((actual) => ({ ...actual, [campo]: valor }));
    setErrores((actuales) => ({ ...actuales, [campo]: "" }));
    setErrorGeneral(null);
    setExito(null);
    setAviso(null);
  }

  // Solicita confirmación antes de descartar el movimiento
  function confirmarCancelar() {
    if (formulario.cantidad === "" && formulario.observaciones === "") {
      router.back();
      return;
    }
    Alert.alert("Cancelar operación", "¿Deseas descartar el movimiento en captura?", [
      { text: "Seguir capturando", style: "cancel" },
      { text: "Descartar", style: "destructive", onPress: () => router.back() },
    ]);
  }

  // Valida y registra el movimiento de inventario
  async function guardar() {
    setErrorGeneral(null);
    setExito(null);
    setAviso(null);
    const erroresLocales = validarMovimiento(formulario, seleccionado?.stock_actual ?? null);
    setErrores(erroresLocales);
    if (hayErrores(erroresLocales)) {
      return;
    }

    setGuardando(true);
    try {
      const { datos } = await registrarMovimiento({
        id_producto: formulario.id_producto as number,
        tipo_movimiento: formulario.tipo_movimiento,
        cantidad: Number(formulario.cantidad),
        observaciones: formulario.observaciones.trim() || null,
      });
      setExito(
        `${datos.movimiento.tipo_movimiento} de ${datos.movimiento.cantidad} registrada. ` +
          `Stock actual de ${datos.producto.nombre}: ${datos.producto.stock_actual}.`,
      );
      if (datos.alerta_generada) {
        setAviso("El producto llegó a su stock mínimo: se generó una alerta de inventario bajo para la propietaria.");
      }
      setFormulario((actual) => ({ ...actual, cantidad: "", observaciones: "" }));
      productos.recargar();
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

  return (
    <Pantalla>
      {productos.error ? (
        <View style={estilos.bloque}>
          <Mensaje tipo="error" texto={productos.error} />
          <Boton titulo="Reintentar" variante="secundario" onPress={productos.recargar} />
        </View>
      ) : null}

      <Mensaje tipo="exito" texto={exito} />
      <Mensaje tipo="aviso" texto={aviso} />

      <Selector
        etiqueta="Producto"
        placeholder="Selecciona un producto"
        opciones={(productos.datos ?? []).map((producto) => ({
          valor: producto.id_producto,
          titulo: producto.nombre,
          subtitulo: `${producto.proveedor} · Stock ${producto.stock_actual} (mín. ${producto.stock_minimo})`,
        }))}
        valor={formulario.id_producto}
        onCambiar={(valor) => cambiar("id_producto", valor)}
        cargando={productos.cargando && !productos.datos}
        deshabilitado={guardando}
        error={errores.id_producto || undefined}
        buscable
      />

      {seleccionado ? <ResumenStock producto={seleccionado} /> : null}

      <ControlSegmentado
        etiqueta="Tipo de movimiento"
        opciones={TIPOS}
        valor={formulario.tipo_movimiento}
        onCambiar={(valor) => cambiar("tipo_movimiento", valor)}
        deshabilitado={guardando}
      />

      <CampoTexto
        etiqueta="Cantidad"
        value={formulario.cantidad}
        onChangeText={(texto) => cambiar("cantidad", texto.replace(/\D/g, ""))}
        placeholder="0"
        keyboardType="numeric"
        maxLength={6}
        editable={!guardando}
        error={errores.cantidad || undefined}
      />

      <CampoTexto
        etiqueta="Observaciones (opcional)"
        value={formulario.observaciones}
        onChangeText={(texto) => cambiar("observaciones", texto)}
        placeholder="Ejemplo: compra a proveedor, uso en servicios"
        multiline
        maxLength={MAX_OBSERVACIONES_INVENTARIO}
        editable={!guardando}
        error={errores.observaciones || undefined}
      />

      <Mensaje tipo="error" texto={errorGeneral} />

      <View style={estilos.botones}>
        <Boton titulo="Registrar movimiento" onPress={guardar} cargando={guardando} />
        <Boton titulo="Cancelar" variante="secundario" onPress={confirmarCancelar} deshabilitado={guardando} />
      </View>
    </Pantalla>
  );
}


// Define los estilos utilizados en la pantalla
const estilos = StyleSheet.create({
  bloque: {
    gap: espacio.sm,
  },
  botones: {
    gap: espacio.md,
    marginTop: espacio.sm,
  },
});