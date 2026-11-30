import { useEffect, useState } from "react";

import { verificarDisponibilidad } from "@/api/citas";
import { mensajeDeError } from "@/api/cliente";


// Define los posibles estados de disponibilidad
export type EstadoDisponibilidad = "inactivo" | "verificando" | "disponible" | "ocupado" | "error";


// Define el resultado de la consulta de disponibilidad
export interface Disponibilidad {
  estado: EstadoDisponibilidad;
  mensaje: string | null;
}


/** ALG-05 (por estilista): consulta la disponibilidad cada vez que cambian estilista, fecha u hora. */

// Consulta la disponibilidad de la estilista seleccionada
export function useDisponibilidad(
  idEstilista: number | null,
  fecha: string | null,
  hora: string | null,
  excluir?: number,
): Disponibilidad {
  const [resultado, setResultado] = useState<Disponibilidad>({ estado: "inactivo", mensaje: null });

  // Realiza una nueva consulta cuando cambian los datos del horario
  useEffect(() => {
    if (!idEstilista || !fecha || !hora) {
      setResultado({ estado: "inactivo", mensaje: null });
      return;
    }

    let activo = true;
    setResultado({ estado: "verificando", mensaje: "Verificando disponibilidad de la estilista..." });

    verificarDisponibilidad(idEstilista, fecha, hora, excluir)
      .then((disponible) => {
        if (!activo) {
          return;
        }
        setResultado(
          disponible
            ? { estado: "disponible", mensaje: "La estilista está disponible en ese horario." }
            : {
                estado: "ocupado",
                mensaje: "La estilista ya tiene una cita en esa fecha y hora. Elige otro horario u otra estilista.",
              },
        );
      })
      .catch((causa: unknown) => {
        if (activo) {
          setResultado({ estado: "error", mensaje: mensajeDeError(causa) });
        }
      });

    return () => {
      activo = false;
    };
  }, [idEstilista, fecha, hora, excluir]);

  return resultado;
}