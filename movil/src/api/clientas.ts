import type { Cliente } from "@/tipos/catalogos";
import type { ClientaDetalle } from "@/tipos/clientas";

import { api } from "./cliente";

export interface DatosClienta {
  nombre: string;
  telefono: string;
  observaciones: string | null;
}

export async function listarClientas(busqueda?: string): Promise<Cliente[]> {
  const { datos } = await api.get<Cliente[]>("/clientes", { busqueda: busqueda?.trim() });
  return datos;
}

export async function obtenerClienta(idCliente: number): Promise<ClientaDetalle> {
  const { datos } = await api.get<ClientaDetalle>(`/clientes/${idCliente}`);
  return datos;
}

export async function registrarClienta(datos: DatosClienta) {
  return api.post<ClientaDetalle>("/clientes", datos);
}

export async function modificarClienta(idCliente: number, datos: DatosClienta) {
  return api.put<ClientaDetalle>(`/clientes/${idCliente}`, datos);
}

export async function eliminarClienta(idCliente: number) {
  return api.delete<null>(`/clientes/${idCliente}`);
}
