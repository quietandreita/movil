import type { Cliente, Estilista, Servicio } from "@/tipos/catalogos";

import { api } from "./cliente";

export async function listarClientes(busqueda?: string): Promise<Cliente[]> {
  const { datos } = await api.get<Cliente[]>("/clientes", { busqueda });
  return datos;
}

export async function listarServicios(): Promise<Servicio[]> {
  const { datos } = await api.get<Servicio[]>("/servicios");
  return datos;
}

export async function listarEstilistas(): Promise<Estilista[]> {
  const { datos } = await api.get<Estilista[]>("/estilistas");
  return datos;
}
