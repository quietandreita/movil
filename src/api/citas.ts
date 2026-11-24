import type { Cita, FiltrosCitas } from "@/tipos/citas";

import { api } from "./cliente";

export interface DatosRegistroCita {
  id_cliente: number;
  id_servicio: number;
  id_estilista: number;
  fecha: string;
  hora: string;
  observaciones: string | null;
}

export type DatosModificacionCita = Omit<DatosRegistroCita, "id_cliente">;

export async function buscarCitas(filtros: FiltrosCitas): Promise<Cita[]> {
  const { datos } = await api.get<Cita[]>("/citas", {
    busqueda: filtros.busqueda,
    fecha: filtros.fecha,
    estado: filtros.estado,
  });
  return datos;
}

export async function obtenerCita(idCita: number): Promise<Cita> {
  const { datos } = await api.get<Cita>(`/citas/${idCita}`);
  return datos;
}

/** ALG-05 ajustado: la disponibilidad se revisa por estilista. */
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

export async function registrarCita(datos: DatosRegistroCita) {
  return api.post<Cita>("/citas", datos);
}

export async function modificarCita(idCita: number, datos: DatosModificacionCita) {
  return api.put<Cita>(`/citas/${idCita}`, datos);
}

export async function cancelarCita(idCita: number, motivo: string | null) {
  return api.patch<Cita>(`/citas/${idCita}/cancelar`, { motivo });
}

export async function completarCita(idCita: number) {
  return api.patch<Cita>(`/citas/${idCita}/completar`);
}
