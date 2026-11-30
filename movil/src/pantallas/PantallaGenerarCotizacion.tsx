import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, StyleSheet, View } from "react-native";

import { listarClientes, listarServicios } from "@/api/catalogos";
import { ErrorApi, mensajeDeError } from "@/api/cliente";
import { generarCotizacion } from "@/api/cotizaciones";
import { Boton } from "@/componentes/Boton";
import { CampoTexto } from "@/componentes/CampoTexto";
import { EditorServiciosCotizacion } from "@/componentes/EditorServiciosCotizacion";
import { Mensaje } from "@/componentes/Mensaje";
import { Pantalla } from "@/componentes/Pantalla";
import { Selector } from "@/componentes/Selector";
import { espacio } from "@/constantes/tema";
import { useConsulta } from "@/hooks/useConsulta";
import type { RenglonFormulario } from "@/tipos/cotizaciones";
import { formatoMoneda } from "@/utilidades/formatos";
import {
  MAX_OBSERVACIONES,
  hayErrores,
  validarCotizacion,
  type ErroresFormulario,
} from "@/utilidades/validaciones";


/** CU-06 Generar Cotización (interfaz 6.2.6) */

// Permite capturar y generar una nueva cotización
export function PantallaGenerarCotizacion() {
  const router = useRouter();
  const clientes = useConsulta(() => listarClientes(), []);
  const servicios = useConsulta(listarServicios, []);

  const [idCliente, setIdCliente] = useState<number | null>(null);
  const [renglones, setRenglones] = useState<RenglonFormulario[]>([]);
  const [observaciones, setObservaciones] = useState("");
  const [errores, setErrores] = useState<ErroresFormulario>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  // Restablece los valores del formulario
  function reiniciar() {
    setIdCliente(null);
    setRenglones([]);
    setObservaciones("");
    setErrores({});
    setErrorGeneral(null);
  }

  // Solicita confirmación antes de descartar la cotización
  function confirmarCancelar() {
    if (idCliente === null && renglones.length === 0) {
      router.back();
      return;
    }
    Alert.alert("Cancelar operación", "¿Deseas descartar la cotización en captura?", [
      { text: "Seguir capturando", style: "cancel" },
      { text: "Descartar", style: "destructive", onPress: () => router.back() },
    ]);
  }

  // Valida los datos y genera la cotización
  async function generar() {
    setErrorGeneral(null);
    const erroresLocales = validarCotizacion(idCliente, renglones, observaciones, true);
    setErrores(erroresLocales);
    if (hayErrores(erroresLocales)) {
      return;
    }

    setGuardando(true);
    try {
      const { datos: cotizacion, mensaje } = await generarCotizacion(
        idCliente as number,
        renglones,
        observaciones.trim() || null,
      );
      Alert.alert(
        mensaje ?? "Cotización generada",
        `Folio ${cotizacion.id_cotizacion} para ${cotizacion.cliente}. Total: ${formatoMoneda(cotizacion.total)}.`,
        [
          { text: "Generar otra", onPress: reiniciar },
          { text: "Ver detalle", onPress: () => router.replace(`/cotizaciones/${cotizacion.id_cotizacion}`) },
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

  // Obtiene el primer error encontrado al cargar los catálogos
  const errorCatalogos = clientes.error ?? servicios.error;

  return (
    <Pantalla>
      {errorCatalogos ? (
        <View style={estilos.bloque}>
          <Mensaje tipo="error" texto={errorCatalogos} />
          <Boton
            titulo="Reintentar"
            variante="secundario"
            onPress={() => {
              clientes.recargar();
              servicios.recargar();
            }}
          />
        </View>
      ) : null}

      <Selector
        etiqueta="Clienta"
        placeholder="Selecciona una clienta"
        opciones={(clientes.datos ?? []).map((cliente) => ({
          valor: cliente.id_cliente,
          titulo: cliente.nombre,
          subtitulo: `Tel. ${cliente.telefono}`,
        }))}
        valor={idCliente}
        onCambiar={(valor) => {
          setIdCliente(valor);
          setErrores((actuales) => ({ ...actuales, id_cliente: "" }));
        }}
        cargando={clientes.cargando && !clientes.datos}
        deshabilitado={guardando}
        error={errores.id_cliente || undefined}
        buscable
      />

      <EditorServiciosCotizacion
        renglones={renglones}
        onCambiar={(nuevos) => {
          setRenglones(nuevos);
          setErrores((actuales) => ({ ...actuales, servicios: "" }));
        }}
        servicios={servicios.datos ?? []}
        cargandoServicios={servicios.cargando && !servicios.datos}
        error={errores.servicios || undefined}
        deshabilitado={guardando}
      />

      <CampoTexto
        etiqueta="Observaciones (opcional)"
        value={observaciones}
        onChangeText={setObservaciones}
        placeholder="Notas para la clienta"
        multiline
        maxLength={MAX_OBSERVACIONES}
        editable={!guardando}
        error={errores.observaciones || undefined}
      />

      <Mensaje tipo="error" texto={errorGeneral} />

      <View style={estilos.botones}>
        <Boton titulo="Generar cotización" onPress={generar} cargando={guardando} />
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