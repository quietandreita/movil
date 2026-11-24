// Define la estructura de una respuesta correcta de la API
export interface RespuestaExito<T> {
  ok: true;
  datos: T;
  mensaje: string | null;
}


// Define la estructura de una respuesta de error de la API
export interface RespuestaError {
  ok: false;
  error: {
    codigo: string;
    mensaje: string;
    detalles?: Record<string, string>;
  };
}


// Define los posibles tipos de respuesta de la API
export type RespuestaAPI<T> = RespuestaExito<T> | RespuestaError;


// Define los datos obtenidos después de realizar una petición
export interface ResultadoPeticion<T> {
  datos: T;
  mensaje: string | null;
}