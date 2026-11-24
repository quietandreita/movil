export type EstadoCita = "Programada" | "Completada" | "Cancelada";

export interface Cita {
  id_cita: number;
  /** AAAA-MM-DD */
  fecha: string;
  /** HH:MM */
  hora: string;
  estado: EstadoCita;
  observaciones: string | null;
  id_cliente: number;
  cliente: string;
  telefono_cliente: string;
  id_servicio: number;
  servicio: string;
  /** Estilista que atiende la cita */
  id_estilista: number;
  estilista: string;
  /** Usuario que registró la cita */
  id_usuario: number;
  registrada_por: string;
}

/** Valores del formulario de cita (registrar y modificar) */
export interface FormularioCita {
  id_cliente: number | null;
  id_servicio: number | null;
  id_estilista: number | null;
  fecha: string | null;
  hora: string | null;
  observaciones: string;
}

export interface FiltrosCitas {
  busqueda?: string;
  fecha?: string | null;
  estado?: EstadoCita;
}
