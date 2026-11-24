// Define los posibles estados de una cotización
export type EstadoCotizacion = "Pendiente" | "Aceptada" | "Rechazada";


/** Cotización como aparece en el historial */
export interface CotizacionResumen {
  id_cotizacion: number;
  /** AAAA-MM-DD */
  fecha: string;
  estado: EstadoCotizacion;
  observaciones: string | null;
  id_cliente: number;
  cliente: string;
  telefono_cliente: string;
  total: number;
  num_servicios: number;
}


// Define los datos de un servicio dentro de una cotización
export interface DetalleCotizacion {
  id_detalle: number;
  id_servicio: number;
  servicio: string;
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
}


/** Cotización completa, con sus servicios */
export interface Cotizacion extends CotizacionResumen {
  detalles: DetalleCotizacion[];
}


/** Renglón editable en Generar / Modificar (el precio lo pone el servidor) */
export interface RenglonFormulario {
  id_servicio: number;
  cantidad: number;
}


// Define los filtros disponibles para consultar el historial
export interface FiltrosHistorial {
  busqueda: string;
  fecha_inicio: string | null;
  fecha_fin: string | null;
}