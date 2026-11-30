import type { Cita, FiltrosCitas } from "@/tipos/citas";

import { api } from "./cliente";

// Define los datos necesarios para registrar una cita
export interface DatosRegistroCita {
  id_cliente: number;
  id_servicio: number;
  id_estilista: number;
  fecha: string;
  hora: string;
  observaciones: string | null;
}

// Define los datos necesarios para modificar una cita
export type DatosModificacionCita = Omit<DatosRegistroCita, "id_cliente">;

// Busca citas utilizando los filtros indicados
export async function buscarCitas(filtros: FiltrosCitas): Promise<Cita[]> {
  const { datos } = await api.get<Cita[]>("/citas", {
    busqueda: filtros.busqueda,
    fecha: filtros.fecha,
    estado: filtros.estado,
  });
  return datos;
}

// Obtiene una cita mediante su identificador
export async function obtenerCita(idCita: number): Promise<Cita> {
  const { datos } = await api.get<Cita>(`/citas/${idCita}`);
  return datos;
}

/** ALG-05 ajustado: la disponibilidad se revisa por estilista. */

// Verifica la disponibilidad de una estilista en una fecha y hora
export async function verificarDisponibilidad(
  idEstilista: number,
  fecha: string,
  hora: string,
  excluir?: number,
): Promise<boolean> {
  const { datos } = await api.get<{ disponible: boolean }>("/citas/disponibilidad", {
    id_estilista: idEstilista,
    fecha,
    hora,
    excluir,
  });
  return datos.disponible;
}

// Registra una nueva cita
export async function registrarCita(datos: DatosRegistroCita) {
  return api.post<Cita>("/citas", datos);
}

// Modifica una cita existente
export async function modificarCita(idCita: number, datos: DatosModificacionCita) {
  return api.put<Cita>(`/citas/${idCita}`, datos);
}

// Cancela una cita y envía el motivo indicado
export async function cancelarCita(idCita: number, motivo: string | null) {
  return api.patch<Cita>(`/citas/${idCita}/cancelar`, { motivo });
}

// Marca una cita como completada
export async function completarCita(idCita: number) {
  return api.patch<Cita>(`/citas/${idCita}/completar`);
}