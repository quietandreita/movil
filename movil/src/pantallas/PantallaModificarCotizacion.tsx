import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";

import { listarServicios } from "@/api/catalogos";
import { ErrorApi, mensajeDeError } from "@/api/cliente";
import { modificarCotizacion, obtenerCotizacion } from "@/api/cotizaciones";
import { Boton } from "@/componentes/Boton";
import { CampoTexto } from "@/componentes/CampoTexto";
import { EditorServiciosCotizacion } from "@/componentes/EditorServiciosCotizacion";
import { InsigniaEstado } from "@/componentes/InsigniaEstado";
import { Mensaje } from "@/componentes/Mensaje";
import { Pantalla } from "@/componentes/Pantalla";
import { colores, espacio, radio, tipografia } from "@/constantes/tema";
import { useConsulta } from "@/hooks/useConsulta";
import type { Cotizacion, RenglonFormulario } from "@/tipos/cotizaciones";
import { formatoFechaLarga } from "@/utilidades/fechas";
import { formatoMoneda } from "@/utilidades/formatos";
import {
  MAX_OBSERVACIONES,
  hayErrores,
  validarCotizacion,
  type ErroresFormulario,
} from "@/utilidades/validaciones";

/** CU-07 Modificar Cotización (interfaz 6.2.7). Acepta ?id= para abrirla directamente. */

// Permite buscar y modificar una cotización
export function PantallaModificarCotizacion() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const servicios = useConsulta(listarServicios, []);

  const [folio, setFolio] = useState(id ?? "");
  const [buscando, setBuscando] = useState(false);
  const [errorBusqueda, setErrorBusqueda] = useState<string | null>(null);

  const [cotizacion, setCotizacion] = useState<Cotizacion | null>(null);
  const [renglones, setRenglones] = useState<RenglonFormulario[]>([]);
  const [observaciones, setObservaciones] = useState("");
  const [errores, setErrores] = useState<ErroresFormulario>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  // Busca una cotización mediante su folio
  const cargar = useCallback(async (texto: string) => {
    setErrorBusqueda(null);
    setExito(null);
    const numero = Number(texto.trim());
    if (!texto.trim() || !Number.isInteger(numero) || numero <= 0) {
      setErrorBusqueda("Escribe un folio de cotización válido (solo números).");
      return;
    }

    setBuscando(true);
    try {
      const encontrada = await obtenerCotizacion(numero);
      setCotizacion(encontrada);
      setRenglones(
        encontrada.detalles.map((detalle) => ({
          id_servicio: detalle.id_servicio,
          cantidad: detalle.cantidad,
        })),
      );
      setObservaciones(encontrada.observaciones ?? "");
      setErrores({});
      setErrorGeneral(null);
    } catch (error) {
      setErrorBusqueda(mensajeDeError(error));
    } finally {
      setBuscando(false);
    }
  }, []);

  // Si se llegó desde el detalle (con ?id=), se carga directamente
  useEffect(() => {
    if (id) {
      void cargar(id);
    }
  }, [id, cargar]);

  // Regresa al formulario de búsqueda
  function volverABusqueda() {
    setCotizacion(null);
    setRenglones([]);
    setObservaciones("");
    setErrores({});
    setErrorGeneral(null);
  }

  // Solicita confirmación antes de descartar los cambios
  function confirmarDescartar() {
    Alert.alert("Cancelar edición", "¿Deseas descartar los cambios realizados?", [
      { text: "Seguir editando", style: "cancel" },
      { text: "Descartar", style: "destructive", onPress: volverABusqueda },
    ]);
  }

  // Valida y guarda los cambios de la cotización
  async function guardar() {
    if (!cotizacion) {
      return;
    }
    setErrorGeneral(null);
    const erroresLocales = validarCotizacion(cotizacion.id_cliente, renglones, observaciones, false);
    setErrores(erroresLocales);
    if (hayErrores(erroresLocales)) {
      return;
    }

    setGuardando(true);
    try {
      const { datos, mensaje } = await modificarCotizacion(
        cotizacion.id_cotizacion,
        renglones,
        observaciones.trim() || null,
      );
      volverABusqueda();
      setExito(
        `${mensaje ?? "Cotización modificada correctamente."} Folio ${datos.id_cotizacion}, nuevo total ${formatoMoneda(datos.total)}.`,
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

  // Muestra el formulario para buscar una cotización
  if (!cotizacion) {
    return (
      <Pantalla>
        <Mensaje tipo="exito" texto={exito} />
        <CampoTexto
          etiqueta="Folio de la cotización"
          value={folio}
          onChangeText={(texto) => setFolio(texto.replace(/\D/g, ""))}
          placeholder="Ejemplo: 12"
          keyboardType="number-pad"
          returnKeyType="search"
          maxLength={9}
          onSubmitEditing={() => cargar(folio)}
          error={errorBusqueda ?? undefined}
        />
        <Boton titulo="Buscar cotización" onPress={() => cargar(folio)} cargando={buscando} />
        <Boton
          titulo="Consultar el historial"
          variante="secundario"
          onPress={() => router.push("/cotizaciones/historial")}
        />
      </Pantalla>
    );
  }

  return (
    <Pantalla>
      <View style={estilos.encabezado}>
        <Text style={estilos.folio}>Folio {cotizacion.id_cotizacion}</Text>
        <Text style={estilos.cliente}>{cotizacion.cliente}</Text>
        <Text style={estilos.secundario}>Generada el {formatoFechaLarga(cotizacion.fecha)}</Text>
        <InsigniaEstado estado={cotizacion.estado} />
      </View>

      <Mensaje tipo="error" texto={servicios.error} />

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
        multiline
        maxLength={MAX_OBSERVACIONES}
        editable={!guardando}
        error={errores.observaciones || undefined}
      />

      <Mensaje tipo="error" texto={errorGeneral} />

      <View style={estilos.botones}>
        <Boton titulo="Guardar cambios" onPress={guardar} cargando={guardando} />
        <Boton titulo="Cancelar edición" variante="secundario" onPress={confirmarDescartar} deshabilitado={guardando} />
      </View>
    </Pantalla>
  );
}

// Define los estilos utilizados en la pantalla
const estilos = StyleSheet.create({
  encabezado: {
    backgroundColor: colores.primarioClaro,
    borderRadius: radio.lg,
    padding: espacio.lg,
    gap: 4,
  },
  folio: {
    fontSize: tipografia.mini,
    fontWeight: "700",
    color: colores.primario,
    textTransform: "uppercase",
  },
  cliente: {
    fontSize: tipografia.subtitulo,
    fontWeight: "700",
    color: colores.texto,
  },
  secundario: {
    fontSize: tipografia.pequeno,
    color: colores.textoSecundario,
  },
  botones: {
    gap: espacio.md,
    marginTop: espacio.sm,
  },
});