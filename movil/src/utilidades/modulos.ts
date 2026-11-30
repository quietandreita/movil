import type { Modulo } from "@/tipos/auth";


// Solo datos de presentación, QUÉ módulos ve cada usuario lo decide el backend
// campo modulos del usuario autenticado
export interface InfoModulo {
  titulo: string;
  descripcion: string;
  ruta: string;
}


// Define la información que se muestra para cada módulo
export const INFO_MODULOS: Record<Modulo, InfoModulo> = {
  citas: {
    titulo: "Gestión de citas",
    descripcion: "Registrar, modificar y cancelar citas",
    ruta: "/citas",
  },
  agenda: {
    titulo: "Consultar agenda",
    descripcion: "Ver las citas programadas por fecha",
    ruta: "/agenda",
  },
  cotizaciones: {
    titulo: "Gestión de cotizaciones",
    descripcion: "Generar, modificar y consultar el historial",
    ruta: "/cotizaciones",
  },
  inventario: {
    titulo: "Gestión de inventario",
    descripcion: "Productos, entradas, salidas y reposición",
    ruta: "/inventario",
  },
  notificaciones: {
    titulo: "Alertas de inventario",
    descripcion: "Productos en su stock mínimo o por debajo",
    ruta: "/notificaciones",
  },
};


// Define el orden en el que se muestran los módulos
export const ORDEN_MODULOS: Modulo[] = ["citas", "agenda", "cotizaciones", "inventario", "notificaciones"];


// Comprueba si un valor corresponde a un módulo válido
export function esModulo(valor: string | undefined): valor is Modulo {
  return valor !== undefined && (ORDEN_MODULOS as string[]).includes(valor);
}