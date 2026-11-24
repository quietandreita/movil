import type {
  Producto,
  Proveedor,
  ResultadoMovimiento,
  ResultadoProducto,
  SolicitudReposicion,
  TipoMovimiento,
} from "@/tipos/inventario";

import { api } from "./cliente";

export async function listarProveedores(): Promise<Proveedor[]> {
  const { datos } = await api.get<Proveedor[]>("/proveedores");
  return datos;
}

export async function consultarProductos(nombre?: string, idProveedor?: number | null): Promise<Producto[]> {
  const { datos } = await api.get<Producto[]>("/productos", {
    nombre: nombre?.trim(),
    id_proveedor: idProveedor || undefined,
  });
  return datos;
}

export async function registrarProducto(datos: {
  nombre: string;
  id_proveedor: number;
  precio: string;
  stock_inicial: number;
  stock_minimo: number;
}) {
  return api.post<ResultadoProducto>("/productos", datos);
}

export async function registrarMovimiento(datos: {
  id_producto: number;
  tipo_movimiento: TipoMovimiento;
  cantidad: number;
  observaciones: string | null;
}) {
  return api.post<ResultadoMovimiento>("/inventario/movimientos", datos);
}

export async function generarSolicitudReposicion(datos: {
  id_producto: number;
  id_proveedor: number;
  cantidad: number;
}) {
  return api.post<SolicitudReposicion>("/reposiciones", datos);
}
