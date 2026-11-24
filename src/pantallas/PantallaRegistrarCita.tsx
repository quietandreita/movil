import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, StyleSheet, View } from "react-native";

import { listarClientes, listarEstilistas, listarServicios } from "@/api/catalogos";
import { registrarCita } from "@/api/citas";
import { ErrorApi, mensajeDeError } from "@/api/cliente";
import { Boton } from "@/componentes/Boton";
import { CamposCita } from "@/componentes/CamposCita";
import { Mensaje } from "@/componentes/Mensaje";
import { Pantalla } from "@/componentes/Pantalla";
import { Selector } from "@/componentes/Selector";
import { espacio } from "@/constantes/tema";
import { useConsulta } from "@/hooks/useConsulta";
import { useDisponibilidad } from "@/hooks/useDisponibilidad";
import type { FormularioCita } from "@/tipos/citas";
import { formatoFechaLarga } from "@/utilidades/fechas";
import { hayErrores, validarCita, type ErroresFormulario } from "@/utilidades/validaciones";


// Define los valores iniciales del formulario
const FORMULARIO_VACIO: FormularioCita = {
  id_cliente: null,
  id_servicio: null,
  id_estilista: null,
  fecha: null,
  hora: null,
  observaciones: "",
};


/** CU-02 Registrar Cita (interfaz 6.2.2) */

// Permite capturar y registrar una nueva cita
export function PantallaRegistrarCita() {
  const router = useRouter();
  const clientes = useConsulta(() => listarClientes(), []);
  const servicios = useConsulta(listarServicios, []);
  const estilistas = useConsulta(listarEstilistas, []);

  const [formulario, setFormulario] = useState<FormularioCita>(FORMULARIO_VACIO);
  const [errores, setErrores] = useState<ErroresFormulario>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  // Consulta la disponibilidad según la estilista y el horario
  const disponibilidad = useDisponibilidad(formulario.id_estilista, formulario.fecha, formulario.hora);

  // Actualiza un campo del formulario
  function cambiar<K extends keyof FormularioCita>(campo: K, valor: FormularioCita[K]) {
    setFormulario((actual) => ({ ...actual, [campo]: valor }));
    setErrores((actuales) => ({ ...actuales, [campo]: "" }));
    setErrorGeneral(null);
  }

  // Valida los datos y registra la cita
  async function guardar() {
    setErrorGeneral(null);
    const erroresLocales = validarCita(formulario, true);
    setErrores(erroresLocales);
    if (hayErrores(erroresLocales)) {
      return;
    }
    if (disponibilidad.estado === "ocupado") {
      setErrorGeneral(disponibilidad.mensaje);
      return;
    }

    setGuardando(true);
    try {
      const { datos: cita, mensaje } = await registrarCita({
        id_cliente: formulario.id_cliente as number,
        id_servicio: formulario.id_servicio as number,
        id_estilista: formulario.id_estilista as number,
        fecha: formulario.fecha as string,
        hora: formulario.hora as string,
        observaciones: formulario.observaciones.trim() || null,
      });
      Alert.alert(
        mensaje ?? "Cita registrada",
        `Folio ${cita.id_cita}: ${cita.cliente}, ${cita.servicio} con ${cita.estilista}, el ${formatoFechaLarga(cita.fecha)} a las ${cita.hora} h.`,
        [
          { text: "Registrar otra", onPress: () => setFormulario(FORMULARIO_VACIO) },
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

  // Obtiene el primer error encontrado al cargar los catálogos
  const errorCatalogos = clientes.error ?? servicios.error ?? estilistas.error;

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
              estilistas.recargar();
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
        valor={formulario.id_cliente}
        onCambiar={(valor) => cambiar("id_cliente", valor)}
        cargando={clientes.cargando && !clientes.datos}
        deshabilitado={guardando}
        error={errores.id_cliente || undefined}
        buscable
      />

      <CamposCita
        formulario={formulario}
        onCambiar={cambiar}
        servicios={servicios.datos ?? []}
        cargandoServicios={servicios.cargando && !servicios.datos}
        estilistas={estilistas.datos ?? []}
        cargandoEstilistas={estilistas.cargando && !estilistas.datos}
        disponibilidad={disponibilidad}
        errores={errores}
        deshabilitado={guardando}
      />

      <Mensaje tipo="error" texto={errorGeneral} />

      <View style={estilos.botones}>
        <Boton
          titulo="Guardar cita"
          onPress={guardar}
          cargando={guardando}
          deshabilitado={disponibilidad.estado === "ocupado" || disponibilidad.estado === "verificando"}
        />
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
  botones: {
    gap: espacio.md,
    marginTop: espacio.sm,
  },
});