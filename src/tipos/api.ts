export interface RespuestaExito<T> {
  ok: true;
  datos: T;
  mensaje: string | null;
}

export interface RespuestaError {
  ok: false;
  error: {
    codigo: string;
    mensaje: string;
    detalles?: Record<string, string>;
  };
}

export type RespuestaAPI<T> = RespuestaExito<T> | RespuestaError;

export interface ResultadoPeticion<T> {
  datos: T;
  mensaje: string | null;
}
