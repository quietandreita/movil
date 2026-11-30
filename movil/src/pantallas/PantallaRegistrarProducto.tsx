import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, StyleSheet, View } from "react-native";

import { ErrorApi, mensajeDeError } from "@/api/cliente";
import { listarProveedores, registrarProducto } from "@/api/inventario";
import { Boton } from "@/componentes/Boton";
import { CampoTexto } from "@/componentes/CampoTexto";
import { Mensaje } from "@/componentes/Mensaje";
import { Pantalla } from "@/componentes/Pantalla";
import { Selector } from "@/componentes/Selector";
import { espacio } from "@/constantes/tema";
import { useConsulta } from "@/hooks/useConsulta";
import type { FormularioProducto } from "@/tipos/inventario";
import { formatoMoneda } from "@/utilidades/formatos";
import { hayErrores, validarProducto, type ErroresFormulario } from "@/utilidades/validaciones";


// Define los valores iniciales del formulario
const FORMULARIO_VACIO: FormularioProducto = {
  nombre: "",
  id_proveedor: null,
  precio: "",
  stock_inicial: "",
  stock_minimo: "",
};


/** CU-09 Registrar Producto (interfaz 6.2.9, ALG-08) */

// Permite capturar y registrar un nuevo producto
export function PantallaRegistrarProducto() {
  const router = useRouter();
  const proveedores = useConsulta(listarProveedores, []);

  const [formulario, setFormulario] = useState<FormularioProducto>(FORMULARIO_VACIO);
  const [errores, setErrores] = useState<ErroresFormulario>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  // Comprueba si se ha capturado algún dato
  const capturado =
    formulario.nombre !== "" ||
    formulario.id_proveedor !== null ||
    formulario.precio !== "" ||
    formulario.stock_inicial !== "" ||
    formulario.stock_minimo !== "";

  // Actualiza un campo del formulario
  function cambiar<K extends keyof FormularioProducto>(campo: K, valor: FormularioProducto[K]) {
    setFormulario((actual) => ({ ...actual, [campo]: valor }));
    setErrores((actuales) => ({ ...actuales, [campo]: "" }));
    setErrorGeneral(null);
  }

  // Restablece los valores del formulario
  function limpiar() {
    setFormulario(FORMULARIO_VACIO);
    setErrores({});
    setErrorGeneral(null);
  }

  // Solicita confirmación antes de descartar los datos capturados
  function confirmarCancelar() {
    if (!capturado) {
      router.back();
      return;
    }
    Alert.alert("Cancelar operación", "¿Deseas descartar el producto en captura?", [
      { text: "Seguir capturando", style: "cancel" },
      { text: "Descartar", style: "destructive", onPress: () => router.back() },
    ]);
  }

  // Valida y registra el producto
  async function guardar() {
    setErrorGeneral(null);
    const erroresLocales = validarProducto(formulario);
    setErrores(erroresLocales);
    if (hayErrores(erroresLocales)) {
      return;
    }

    setGuardando(true);
    try {
      const { datos, mensaje } = await registrarProducto({
        nombre: formulario.nombre.trim(),
        id_proveedor: formulario.id_proveedor as number,
        precio: formulario.precio.trim(),
        stock_inicial: Number(formulario.stock_inicial),
        stock_minimo: Number(formulario.stock_minimo),
      });
      const { producto } = datos;
      const aviso = datos.alerta_generada
        ? "\n\nEl stock inicial está en su mínimo o por debajo: se generó una alerta de inventario bajo para la propietaria."
        : "";
      Alert.alert(
        mensaje ?? "Producto registrado",
        `${producto.nombre} (${producto.proveedor}) · ${formatoMoneda(producto.precio)} · Stock ${producto.stock_actual}, mínimo ${producto.stock_minimo}.${aviso}`,
        [
          { text: "Registrar otro", onPress: limpiar },
          { text: "Volver", onPress: () => router.back() },
        ],
      );
    } catch (error) {
      if (error instanceof ErrorApi && error.detalles) {
        setErrores(error.detalles);
      }
      setErrorGeneral(mensajeDeError(error));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Pantalla>
      {proveedores.error ? (
        <View style={estilos.bloque}>
          <Mensaje tipo="error" texto={proveedores.error} />
          <Boton titulo="Reintentar" variante="secundario" onPress={proveedores.recargar} />
        </View>
      ) : null}

      <CampoTexto
        etiqueta="Nombre del producto"
        value={formulario.nombre}
        onChangeText={(texto) => cambiar("nombre", texto)}
        placeholder="Ejemplo: Shampoo hidratante 1 L"
        maxLength={100}
        editable={!guardando}
        error={errores.nombre || undefined}
      />

      <Selector
        etiqueta="Proveedor"
        placeholder="Selecciona un proveedor"
        opciones={(proveedores.datos ?? []).map((proveedor) => ({
          valor: proveedor.id_proveedor,
          titulo: proveedor.nombre,
          subtitulo: `Tel. ${proveedor.telefono}`,
        }))}
        valor={formulario.id_proveedor}
        onCambiar={(valor) => cambiar("id_proveedor", valor)}
        cargando={proveedores.cargando && !proveedores.datos}
        deshabilitado={guardando}
        error={errores.id_proveedor || undefined}
      />

      <CampoTexto
        etiqueta="Precio"
        value={formulario.precio}
        onChangeText={(texto) => cambiar("precio", texto.replace(",", "."))}
        placeholder="0.00"
        keyboardType="decimal-pad"
        maxLength={11}
        editable={!guardando}
        error={errores.precio || undefined}
      />

      <View style={estilos.fila}>
        <View style={estilos.columna}>
          <CampoTexto
            etiqueta="Stock inicial"
            value={formulario.stock_inicial}
            onChangeText={(texto) => cambiar("stock_inicial", texto.replace(/\D/g, ""))}
            placeholder="0"
            keyboardType="number-pad"
            maxLength={7}
            editable={!guardando}
            error={errores.stock_inicial || undefined}
          />
        </View>
        <View style={estilos.columna}>
          <CampoTexto
            etiqueta="Stock mínimo"
            value={formulario.stock_minimo}
            onChangeText={(texto) => cambiar("stock_minimo", texto.replace(/\D/g, ""))}
            placeholder="0"
            keyboardType="number-pad"
            maxLength={7}
            editable={!guardando}
            error={errores.stock_minimo || undefined}
          />
        </View>
      </View>

      <Mensaje tipo="error" texto={errorGeneral} />

      <View style={estilos.botones}>
        <Boton titulo="Registrar producto" onPress={guardar} cargando={guardando} />
        <Boton titulo="Limpiar formulario" variante="secundario" onPress={limpiar} deshabilitado={guardando} />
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
  fila: {
    flexDirection: "row",
    gap: espacio.md,
  },
  columna: {
    flex: 1,
  },
  botones: {
    gap: espacio.md,
    marginTop: espacio.sm,
  },
});