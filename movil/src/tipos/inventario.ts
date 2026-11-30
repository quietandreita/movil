// Define los tipos de movimiento disponibles
export type TipoMovimiento = "Entrada" | "Salida";


// Define los datos de un proveedor
export interface Proveedor {
  id_proveedor: number;
  nombre: string;
  telefono: string;
  correo: string | null;
}


// Define los datos de un producto
export interface Producto {
  id_producto: number;
  nombre: string;
  precio: number;
  stock_actual: number;
  stock_minimo: number;
  id_proveedor: number;
  proveedor: string;
  /** stock_actual <= stock_minimo (ALG-10) */
  inventario_bajo: boolean;
}


// Define los datos de un movimiento de inventario
export interface Movimiento {
  id_movimiento: number;
  id_producto: number;
  tipo_movimiento: TipoMovimiento;
  cantidad: number;
  /** AAAA-MM-DDTHH:MM:SS */
  fecha: string;
  observaciones: string | null;
}


// Define el resultado obtenido al registrar un producto
export interface ResultadoProducto {
  producto: Producto;
  alerta_generada: boolean;
}


// Define el resultado obtenido al registrar un movimiento
export interface ResultadoMovimiento {
  movimiento: Movimiento;
  producto: Producto;
  alerta_generada: boolean;
}


// Define los datos de una solicitud de reposición
export interface SolicitudReposicion {
  id_solicitud: number;
  id_producto: number;
  producto: string;
  id_proveedor: number;
  proveedor: string;
  cantidad: number;
  fecha: string;
  estado: "Pendiente" | "Enviada" | "Atendida";
}


// Define los datos de una alerta de inventario
export interface AlertaInventario {
  id_notificacion: number;
  mensaje: string;
  fecha_registro: string;
  fecha_envio: string | null;
  estado: "Pendiente" | "Enviada" | "Fallida";
  id_producto: number;
  producto: string;
  /** Existencias actuales del producto (no las del momento de la alerta) */
  stock_actual: number;
  stock_minimo: number;
  sigue_bajo: boolean;
  id_proveedor: number;
  proveedor: string;
}


/** Valores del formulario Registrar producto (los números se capturan como texto) */
export interface FormularioProducto {
  nombre: string;
  id_proveedor: number | null;
  precio: string;
  stock_inicial: string;
  stock_minimo: string;
}


// Define los valores utilizados en el formulario de movimiento
export interface FormularioMovimiento {
  id_producto: number | null;
  tipo_movimiento: TipoMovimiento;
  cantidad: string;
  observaciones: string;
}