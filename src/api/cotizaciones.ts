import type {
  Cotizacion,
  CotizacionResumen,
  FiltrosHistorial,
  RenglonFormulario,
} from "@/tipos/cotizaciones";

import { api } from "./cliente";

export async function buscarCotizaciones(filtros: FiltrosHistorial): Promise<CotizacionResumen[]> {
  const { datos } = await api.get<CotizacionResumen[]>("/cotizaciones", {
    busqueda: filtros.busqueda.trim(),
    fecha_inicio: filtros.fecha_inicio,
    fecha_fin: filtros.fecha_fin,
  });
  return datos;
}

export async function obtenerCotizacion(idCotizacion: number): Promise<Cotizacion> {
  const { datos } = await api.get<Cotizacion>(`/cotizaciones/${idCotizacion}`);
  return datos;
}

// Solo se envían servicio y cantidad: precios, subtotales y total los calcula el servidor.
export async function generarCotizacion(
  idCliente: number,
  servicios: RenglonFormulario[],
  observaciones: string | null,
) {
  return api.post<Cotizacion>("/cotizaciones", {
    id_cliente: idCliente,
    servicios,
    observaciones,
  });
}

export async function modificarCotizacion(
  idCotizacion: number,
  servicios: RenglonFormulario[],
  observaciones: string | null,
) {
  return api.put<Cotizacion>(`/cotizaciones/${idCotizacion}`, { servicios, observaciones });
}
