// Define los datos de un cliente
export interface Cliente {
  id_cliente: number;
  nombre: string;
  telefono: string;
  observaciones: string | null;
}


/** Estilista activa (para asignar citas y filtrar la agenda) */
export interface Estilista {
  id_usuario: number;
  nombre: string;
}


// Define los datos de un servicio
export interface Servicio {
  id_servicio: number;
  nombre: string;
  descripcion: string | null;
  precio_base: number;
}