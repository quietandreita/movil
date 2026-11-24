import { useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";

import { listarEstilistas, listarServicios } from "@/api/catalogos";
import { modificarCita } from "@/api/citas";
import { ErrorApi, mensajeDeError } from "@/api/cliente";
import { Boton } from "@/componentes/Boton";
import { BuscadorCitas } from "@/componentes/BuscadorCitas";
import { CamposCita } from "@/componentes/CamposCita";
import { Mensaje } from "@/componentes/Mensaje";
import { Pantalla } from "@/componentes/Pantalla";
import { colores, espacio, radio, tipografia } from "@/constantes/tema";
import { useConsulta } from "@/hooks/useConsulta";
import { useDisponibilidad } from "@/hooks/useDisponibilidad";
import type { Cita, FormularioCita } from "@/tipos/citas";
import { hayErrores, validarCita, type ErroresFormulario } from "@/utilidades/validaciones";


// Obtiene los valores del formulario a partir de una cita
function formularioDesdeCita(cita: Cita): FormularioCita {
  return {
    id_cliente: cita.id_cliente,
    id_servicio: cita.id_servicio,
    id_estilista: cita.id_estilista,
    fecha: cita.fecha,
    hora: cita.hora,
    observaciones: cita.observaciones ?? "",
  };
}


/** CU-03 Modificar Cita (interfaz 6.2.3) */

// Permite seleccionar y modificar una cita
export function PantallaModificarCita() {
  const servicios = useConsulta(listarServicios, []);
  const estilistas = useConsulta(listarEstilistas, []);

  const [cita, setCita] = useState<Cita | null>(null);
  const [formulario, setFormulario] = useState<FormularioCita | null>(null);
  const [errores, setErrores] = useState<ErroresFormulario>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  // Al validar disponibilidad se excluye la propia cita
  const disponibilidad = useDisponibilidad(
    formulario?.id_estilista ?? null,
    formulario?.fecha ?? null,
    formulario?.hora ?? null,
    cita?.id_cita,
  );

  // Guarda la cita seleccionada y carga sus datos en el formulario
  function seleccionar(citaElegida: Cita) {
    setCita(citaElegida);
    setFormulario(formularioDesdeCita(citaElegida));
    setErrores({});
    setErrorGeneral(null);
    setExito(null);
  }

  // Regresa a la búsqueda de citas
  function volverABusqueda() {
    setCita(null);
    setFormulario(null);
    setErrores({});
    setErrorGeneral(null);
  }

  // Actualiza un campo del formulario
  function cambiar<K extends keyof FormularioCita>(campo: K, valor: FormularioCita[K]) {
    setFormulario((actual) => (actual ? { ...actual, [campo]: valor } : actual));
    setErrores((actuales) => ({ ...actuales, [campo]: "" }));
    setErrorGeneral(null);
  }

  // Solicita confirmación antes de descartar los cambios
  function confirmarDescartar() {
    Alert.alert("Cancelar edición", "¿Deseas descartar los cambios realizados?", [
      { text: "Seguir editando", style: "cancel" },
      { text: "Descartar", style: "destructive", onPress: volverABusqueda },
    ]);
  }

  // Valida y guarda los cambios de la cita
  async function guardar() {
    if (!cita || !formulario) {
      return;
    }
    setErrorGeneral(null);
    const erroresLocales = validarCita(formulario, false);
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
      const { datos, mensaje } = await modificarCita(cita.id_cita, {
        id_servicio: formulario.id_servicio as number,
        id_estilista: formulario.id_estilista as number,
        fecha: formulario.fecha as string,
        hora: formulario.hora as string,
        observaciones: formulario.observaciones.trim() || null,
      });
      volverABusqueda();
      setExito(`${mensaje ?? "Cita modificada correctamente."} Folio ${datos.id_cita}.`);
    } catch (error) {
      if (error instanceof ErrorApi && error.detalles) {
        setErrores(error.detalles);
      }
      setErrorGeneral(mensajeDeError(error));
    } finally {
      setGuardando(false);
    }
  }

  // Muestra el buscador cuando no hay una cita seleccionada
  if (!cita || !formulario) {
    return (
      <Pantalla>
        <Mensaje tipo="exito" texto={exito} />
        <BuscadorCitas estado="Programada" onSeleccionar={seleccionar} />
      </Pantalla>
    );
  }

  return (
    <Pantalla>
      <View style={estilos.encabezado}>
        <Text style={estilos.folio}>Folio {cita.id_cita}</Text>
        <Text style={estilos.cliente}>{cita.cliente}</Text>
        <Text style={estilos.telefono}>Tel. {cita.telefono_cliente}</Text>
      </View>

      <Mensaje tipo="error" texto={servicios.error ?? estilistas.error} />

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
          titulo="Guardar cambios"
          onPress={guardar}
          cargando={guardando}
          deshabilitado={disponibilidad.estado === "ocupado" || disponibilidad.estado === "verificando"}
        />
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
    gap: 2,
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
  telefono: {
    fontSize: tipografia.pequeno,
    color: colores.textoSecundario,
  },
  botones: {
    gap: espacio.md,
    marginTop: espacio.sm,
  },
});