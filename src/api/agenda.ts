import type { Cita } from "@/tipos/citas";

import { api } from "./cliente";

/**
 * Citas de la fecha indicada, ordenadas por hora (las ordena el servidor).
 * Para la estilista, el servidor devuelve solo sus citas aunque se envíe otro filtro.
 */
export async function obtenerAgenda(fecha: string, idEstilista?: number | null): Promise<Cita[]> {
  const { datos } = await api.get<Cita[]>("/agenda", {
    fecha,
    id_estilista: idEstilista || undefined,
  });
  return datos;
}
