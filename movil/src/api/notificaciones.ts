import type { AlertaInventario } from "@/tipos/inventario";

import { api } from "./cliente";


/** Alertas de inventario bajo de la propietaria, de la más reciente a la más antigua. */

// Obtiene las alertas relacionadas con el inventario bajo
export async function listarAlertasInventario(): Promise<AlertaInventario[]> {
  const { datos } = await api.get<AlertaInventario[]>("/notificaciones");
  return datos;
}