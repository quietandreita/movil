import type { Cliente } from "./catalogos";

/** Detalle de una clienta, con cuántas citas y cotizaciones tiene registradas */
export interface ClientaDetalle extends Cliente {
  num_citas: number;
  num_cotizaciones: number;
}

export interface FormularioClienta {
  nombre: string;
  telefono: string;
  observaciones: string;
}
