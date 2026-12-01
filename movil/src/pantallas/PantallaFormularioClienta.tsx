import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";

import { eliminarClienta, modificarClienta, obtenerClienta, registrarClienta } from "@/api/clientas";
import { ErrorApi, mensajeDeError } from "@/api/cliente";
import { Boton } from "@/componentes/Boton";
import { CampoTexto } from "@/componentes/CampoTexto";
import { Cargando } from "@/componentes/Cargando";
import { Mensaje } from "@/componentes/Mensaje";
import { Pantalla } from "@/componentes/Pantalla";
import { colores, espacio, radio, tipografia } from "@/constantes/tema";
import type { ClientaDetalle, FormularioClienta } from "@/tipos/clientas";
import {
  hayErrores,
  limpiarTelefono,
  MAX_OBSERVACIONES,
  validarClienta,
  type ErroresFormulario,
} from "@/utilidades/validaciones";

const FORMULARIO_VACIO: FormularioClienta = { nombre: "", telefono: "", observaciones: "" };

interface Props {
  /** Sin id: registrar clienta nueva. Con id: ver, modificar o eliminar esa clienta. */
  idCliente?: number;
}

export function PantallaFormularioClienta({ idCliente }: Props) {
  const esNueva = idCliente === undefined;
  const router = useRouter();

  const [formulario, setFormulario] = useState<FormularioClienta>(FORMULARIO_VACIO);
  const [clienta, setClienta] = useState<ClientaDetalle | null>(null);
  const [errores, setErrores] = useState<ErroresFormulario>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);

  // Al editar se cargan los datos de la clienta una sola vez (así no se pierde lo capturado)
  useEffect(() => {
    if (idCliente === undefined) {
      return;
    }
    let activo = true;
    setErrorCarga(null);
    obtenerClienta(idCliente)
      .then((datos) => {
        if (activo) {
          mostrar(datos);
        }
      })
      .catch((error: unknown) => {
        if (activo) {
          setErrorCarga(mensajeDeError(error));
        }
      });
    return () => {
      activo = false;
    };
  }, [idCliente, intento]);

  function mostrar(datos: ClientaDetalle) {
    setClienta(datos);
    setFormulario({
      nombre: datos.nombre,
      telefono: datos.telefono,
      observaciones: datos.observaciones ?? "",
    });
  }

  function cambiar<K extends keyof FormularioClienta>(campo: K, valor: FormularioClienta[K]) {
    setFormulario((actual) => ({ ...actual, [campo]: valor }));
    setErrores((actuales) => ({ ...actuales, [campo]: "" }));
    setErrorGeneral(null);
    setExito(null);
  }

  function manejarError(error: unknown) {
    if (error instanceof ErrorApi && error.detalles) {
      setErrores(error.detalles);
    }
    setErrorGeneral(mensajeDeError(error));
  }

  async function guardar() {
    setErrorGeneral(null);
    setExito(null);
    const erroresLocales = validarClienta(formulario);
    setErrores(erroresLocales);
    if (hayErrores(erroresLocales)) {
      return;
    }

    const datos = {
      nombre: formulario.nombre.trim(),
      telefono: limpiarTelefono(formulario.telefono),
      observaciones: formulario.observaciones.trim() || null,
    };

    setGuardando(true);
    try {
      if (esNueva) {
        const { datos: nueva, mensaje } = await registrarClienta(datos);
        Alert.alert(mensaje ?? "Clienta registrada", `${nueva.nombre} ya aparece en la lista de clientas.`, [
          { text: "Registrar otra", onPress: () => setFormulario(FORMULARIO_VACIO) },
          { text: "Volver", onPress: () => router.back() },
        ]);
      } else {
        const { datos: actualizada, mensaje } = await modificarClienta(idCliente as number, datos);
        mostrar(actualizada);
        setExito(mensaje ?? "Datos de la clienta actualizados.");
      }
    } catch (error) {
      manejarError(error);
    } finally {
      setGuardando(false);
    }
  }

  function confirmarEliminar() {
    if (!clienta) {
      return;
    }
    Alert.alert("Eliminar clienta", `¿Deseas eliminar a ${clienta.nombre}? Esta acción no se puede deshacer.`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Eliminar",
        style: "destructive",
        onPress: async () => {
          setGuardando(true);
          setErrorGeneral(null);
          try {
            const { mensaje } = await eliminarClienta(clienta.id_cliente);
            Alert.alert(mensaje ?? "Clienta eliminada", undefined, [{ text: "Aceptar", onPress: () => router.back() }]);
          } catch (error) {
            manejarError(error);
          } finally {
            setGuardando(false);
          }
        },
      },
    ]);
  }

  if (!esNueva && !clienta) {
    return (
      <Pantalla>
        {errorCarga ? (
          <View style={estilos.bloque}>
            <Mensaje tipo="error" texto={errorCarga} />
            <Boton titulo="Reintentar" variante="secundario" onPress={() => setIntento((n) => n + 1)} />
            <Boton titulo="Volver" variante="secundario" onPress={() => router.back()} />
          </View>
        ) : (
          <Cargando texto="Cargando datos de la clienta..." />
        )}
      </Pantalla>
    );
  }

  const conHistorial = clienta !== null && (clienta.num_citas > 0 || clienta.num_cotizaciones > 0);

  return (
    <Pantalla>
      {clienta ? (
        <View style={estilos.resumen}>
          <Text style={estilos.resumenTitulo}>Historial</Text>
          <Text style={estilos.resumenTexto}>
            {clienta.num_citas} {clienta.num_citas === 1 ? "cita" : "citas"} ·{" "}
            {clienta.num_cotizaciones} {clienta.num_cotizaciones === 1 ? "cotización" : "cotizaciones"}
          </Text>
        </View>
      ) : null}

      <CampoTexto
        etiqueta="Nombre completo"
        value={formulario.nombre}
        onChangeText={(texto) => cambiar("nombre", texto)}
        placeholder="Ejemplo: Ana Gutiérrez Pérez"
        autoCapitalize="words"
        maxLength={100}
        editable={!guardando}
        error={errores.nombre || undefined}
      />

      <CampoTexto
        etiqueta="Teléfono"
        value={formulario.telefono}
        onChangeText={(texto) => cambiar("telefono", texto.replace(/[^\d\s\-()]/g, ""))}
        placeholder="10 dígitos"
        keyboardType="phone-pad"
        maxLength={16}
        editable={!guardando}
        error={errores.telefono || undefined}
      />

      <CampoTexto
        etiqueta="Observaciones (opcional)"
        value={formulario.observaciones}
        onChangeText={(texto) => cambiar("observaciones", texto)}
        placeholder="Alergias, preferencias, etc."
        multiline
        maxLength={MAX_OBSERVACIONES}
        editable={!guardando}
        error={errores.observaciones || undefined}
      />

      <Mensaje tipo="error" texto={errorGeneral} />
      <Mensaje tipo="exito" texto={exito} />

      <View style={estilos.botones}>
        <Boton titulo={esNueva ? "Registrar clienta" : "Guardar cambios"} onPress={guardar} cargando={guardando} />
        {!esNueva && !conHistorial ? (
          <Boton titulo="Eliminar clienta" variante="peligro" onPress={confirmarEliminar} deshabilitado={guardando} />
        ) : null}
        <Boton titulo="Volver" variante="secundario" onPress={() => router.back()} deshabilitado={guardando} />
      </View>

      {conHistorial ? (
        <Text style={estilos.nota}>
          Esta clienta tiene citas o cotizaciones, por eso no se puede eliminar. Puedes modificar sus datos.
        </Text>
      ) : null}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  bloque: {
    gap: espacio.sm,
  },
  resumen: {
    backgroundColor: colores.primarioClaro,
    borderRadius: radio.md,
    padding: espacio.md,
    gap: 2,
  },
  resumenTitulo: {
    fontSize: tipografia.mini,
    fontWeight: "700",
    color: colores.textoSecundario,
    textTransform: "uppercase",
  },
  resumenTexto: {
    fontSize: tipografia.cuerpo,
    fontWeight: "600",
    color: colores.primario,
  },
  botones: {
    gap: espacio.md,
    marginTop: espacio.sm,
  },
  nota: {
    fontSize: tipografia.pequeno,
    color: colores.textoSecundario,
    textAlign: "center",
  },
});
