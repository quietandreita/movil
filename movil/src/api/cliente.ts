import { API_URL, TIEMPO_ESPERA_MS } from "@/constantes/config";
import type { RespuestaAPI, ResultadoPeticion } from "@/tipos/api";
import { guardarToken } from "@/utilidades/almacenamiento";


// Representa los errores recibidos desde la API
export class ErrorApi extends Error {
  estado: number;
  codigo: string;
  detalles?: Record<string, string>;

  // Guarda la información relacionada con el error
  constructor(mensaje: string, estado: number, codigo: string, detalles?: Record<string, string>) {
    super(mensaje);
    this.name = "ErrorApi";
    this.estado = estado;
    this.codigo = codigo;
    this.detalles = detalles;
  }
}


// Define los métodos y parámetros permitidos en las peticiones
type Metodo = "GET" | "POST" | "PUT" | "PATCH";
type Parametros = Record<string, string | number | undefined | null>;


// Define las opciones disponibles para realizar una petición
interface OpcionesPeticion {
  metodo?: Metodo;
  cuerpo?: unknown;
  parametros?: Parametros;
}


let tokenActual: string | null = null;
let alInvalidarSesion: ((mensaje: string) => void) | null = null;


// Establece el token utilizado en las peticiones
export function establecerToken(token: string | null): void {
  tokenActual = token;
}


/** El contexto de autenticación se registra aquí para enterarse cuando el servidor rechaza la sesión. */
export function registrarManejadorSesionInvalida(manejador: ((mensaje: string) => void) | null): void {
  alInvalidarSesion = manejador;
}


// Construye la dirección de la petición con sus parámetros
function construirUrl(ruta: string, parametros?: Parametros): string {
  const consulta = Object.entries(parametros ?? {})
    .filter(([, valor]) => valor !== undefined && valor !== null && `${valor}`.trim() !== "")
    .map(([clave, valor]) => `${encodeURIComponent(clave)}=${encodeURIComponent(String(valor))}`)
    .join("&");
  return `${API_URL}${ruta}${consulta ? `?${consulta}` : ""}`;
}


// Realiza una petición al servidor y procesa su respuesta
async function peticion<T>(ruta: string, opciones: OpcionesPeticion = {}): Promise<ResultadoPeticion<T>> {
  if (!API_URL) {
    throw new ErrorApi(
      "Falta configurar EXPO_PUBLIC_API_URL en el archivo movil/.env.",
      0,
      "SIN_CONFIGURACION",
    );
  }

  // Prepara los encabezados necesarios para la petición
  const encabezados: Record<string, string> = { Accept: "application/json" };
  if (opciones.cuerpo !== undefined) {
    encabezados["Content-Type"] = "application/json";
  }
  const tokenEnviado = tokenActual;
  if (tokenEnviado) {
    encabezados.Authorization = `Bearer ${tokenEnviado}`;
  }

  // Controla el tiempo máximo de espera de la petición
  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), TIEMPO_ESPERA_MS);

  let respuesta: Response;
  try {
    respuesta = await fetch(construirUrl(ruta, opciones.parametros), {
      method: opciones.metodo ?? "GET",
      headers: encabezados,
      body: opciones.cuerpo !== undefined ? JSON.stringify(opciones.cuerpo) : undefined,
      signal: controlador.signal,
    });
  } catch {
    throw new ErrorApi(
      "No fue posible conectar con el servidor. Verifica tu conexión a internet y que la API esté encendida.",
      0,
      "SIN_CONEXION",
    );
  } finally {
    clearTimeout(temporizador);
  }

  // Renovación de la sesión por actividad
  const tokenRenovado = respuesta.headers.get("X-Token-Renovado");
  if (tokenRenovado && tokenActual === tokenEnviado) {
    tokenActual = tokenRenovado;
    guardarToken(tokenRenovado).catch(() => undefined);
  }

  // Convierte la respuesta recibida en datos utilizables
  let cuerpo: RespuestaAPI<T> | null = null;
  try {
    cuerpo = (await respuesta.json()) as RespuestaAPI<T>;
  } catch {
    cuerpo = null;
  }

  // Comprueba si el servidor devolvió un error
  if (!respuesta.ok || !cuerpo || cuerpo.ok === false) {
    const error =
      cuerpo && cuerpo.ok === false
        ? new ErrorApi(cuerpo.error.mensaje, respuesta.status, cuerpo.error.codigo, cuerpo.error.detalles)
        : new ErrorApi("El servidor respondió de forma inesperada.", respuesta.status, "RESPUESTA_INVALIDA");

    // Si una sesión existente fue rechazada (expirada, cerrada o cuenta inactiva), se vuelve al Login.
    if (respuesta.status === 401 && tokenEnviado && alInvalidarSesion) {
      alInvalidarSesion(error.message);
    }
    throw error;
  }

  return { datos: cuerpo.datos, mensaje: cuerpo.mensaje };
}


// Define los métodos disponibles para comunicarse con la API
export const api = {
  get: <T>(ruta: string, parametros?: Parametros) => peticion<T>(ruta, { metodo: "GET", parametros }),
  post: <T>(ruta: string, cuerpo?: unknown) => peticion<T>(ruta, { metodo: "POST", cuerpo: cuerpo ?? {} }),
  put: <T>(ruta: string, cuerpo: unknown) => peticion<T>(ruta, { metodo: "PUT", cuerpo }),
  patch: <T>(ruta: string, cuerpo?: unknown) => peticion<T>(ruta, { metodo: "PATCH", cuerpo: cuerpo ?? {} }),
};


// Obtiene un mensaje sencillo a partir de un error
export function mensajeDeError(error: unknown): string {
  if (error instanceof ErrorApi) {
    return error.message;
  }
  return "Ocurrió un error inesperado. Intenta de nuevo.";
}