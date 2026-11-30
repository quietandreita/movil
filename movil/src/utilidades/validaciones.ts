import type { FormularioCita } from "@/tipos/citas";
import type { RenglonFormulario } from "@/tipos/cotizaciones";
import type { FormularioMovimiento, FormularioProducto } from "@/tipos/inventario";

import { esFechaPasada, esHoraPasada } from "./fechas";


// Define las mismas reglas de validación utilizadas por el backend
const PATRON_CORREO = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export const MAX_OBSERVACIONES = 500;
export const MAX_MOTIVO = 300;
export const MAX_CANTIDAD = 999;
export const MAX_STOCK = 1000000;
export const MAX_CANTIDAD_INVENTARIO = 100000;
export const MAX_OBSERVACIONES_INVENTARIO = 300;

const PATRON_ENTERO = /^\d+$/;
const PATRON_IMPORTE = /^\d+(\.\d{1,2})?$/;


// Define los errores relacionados con cada campo
export type ErroresFormulario = Record<string, string>;


// Comprueba si el correo tiene un formato válido
export function esCorreoValido(correo: string): boolean {
  return PATRON_CORREO.test(correo.trim());
}


// Valida los datos necesarios para iniciar sesión
export function validarLogin(correo: string, contrasena: string): ErroresFormulario {
  const errores: ErroresFormulario = {};

  if (correo.trim() === "") {
    errores.correo = "El campo correo electrónico es obligatorio.";
  } else if (!esCorreoValido(correo)) {
    errores.correo = "El correo electrónico no tiene un formato válido.";
  }

  if (contrasena === "") {
    errores.contrasena = "El campo contraseña es obligatorio.";
  }

  return errores;
}


// Valida los datos utilizados para registrar o modificar una cita
export function validarCita(formulario: FormularioCita, requiereCliente: boolean): ErroresFormulario {
  const errores: ErroresFormulario = {};

  if (requiereCliente && formulario.id_cliente === null) {
    errores.id_cliente = "Selecciona una clienta.";
  }
  if (formulario.id_servicio === null) {
    errores.id_servicio = "Selecciona un servicio.";
  }
  if (formulario.id_estilista === null) {
    errores.id_estilista = "Selecciona la estilista que atenderá la cita.";
  }
  if (!formulario.fecha) {
    errores.fecha = "Selecciona la fecha de la cita.";
  } else if (esFechaPasada(formulario.fecha)) {
    errores.fecha = "No se permiten fechas anteriores al día actual.";
  }
  if (!formulario.hora) {
    errores.hora = "Selecciona la hora de la cita.";
  } else if (formulario.fecha && esHoraPasada(formulario.fecha, formulario.hora)) {
    errores.hora = "La hora seleccionada ya pasó.";
  }
  if (formulario.observaciones.trim().length > MAX_OBSERVACIONES) {
    errores.observaciones = `Las observaciones admiten máximo ${MAX_OBSERVACIONES} caracteres.`;
  }

  return errores;
}


// Valida los datos utilizados para generar o modificar una cotización
export function validarCotizacion(
  idCliente: number | null,
  renglones: RenglonFormulario[],
  observaciones: string,
  requiereCliente: boolean,
): ErroresFormulario {
  const errores: ErroresFormulario = {};

  if (requiereCliente && idCliente === null) {
    errores.id_cliente = "Selecciona una clienta.";
  }
  if (renglones.length === 0) {
    errores.servicios = "Agrega al menos un servicio a la cotización.";
  } else if (
    renglones.some(
      (renglon) =>
        !Number.isInteger(renglon.cantidad) || renglon.cantidad <= 0 || renglon.cantidad > MAX_CANTIDAD,
    )
  ) {
    errores.servicios = `Las cantidades deben estar entre 1 y ${MAX_CANTIDAD}.`;
  }
  if (observaciones.trim().length > MAX_OBSERVACIONES) {
    errores.observaciones = `Las observaciones admiten máximo ${MAX_OBSERVACIONES} caracteres.`;
  }

  return errores;
}


// Valida que la fecha final no sea anterior a la inicial
export function validarRangoFechas(inicio: string | null, fin: string | null): ErroresFormulario {
  if (inicio && fin && inicio > fin) {
    return { fecha_fin: "La fecha final no puede ser anterior a la fecha inicial." };
  }
  return {};
}


// Valida los datos necesarios para registrar un producto
export function validarProducto(formulario: FormularioProducto): ErroresFormulario {
  const errores: ErroresFormulario = {};

  if (formulario.nombre.trim() === "") {
    errores.nombre = "El campo nombre del producto es obligatorio.";
  } else if (formulario.nombre.trim().length > 100) {
    errores.nombre = "El nombre admite máximo 100 caracteres.";
  }
  if (formulario.id_proveedor === null) {
    errores.id_proveedor = "Selecciona un proveedor.";
  }

  const precio = formulario.precio.trim();
  if (precio === "") {
    errores.precio = "El campo precio es obligatorio.";
  } else if (!PATRON_IMPORTE.test(precio)) {
    errores.precio = "Escribe un precio válido, con máximo dos decimales (ejemplo: 185.50).";
  } else if (Number(precio) <= 0) {
    errores.precio = "El precio debe ser mayor a cero.";
  }

  // Valida el stock inicial y el stock mínimo
  const validarExistencia = (campo: "stock_inicial" | "stock_minimo", etiqueta: string) => {
    const valor = formulario[campo].trim();
    if (valor === "") {
      errores[campo] = `El campo ${etiqueta} es obligatorio.`;
    } else if (!PATRON_ENTERO.test(valor)) {
      errores[campo] = `El ${etiqueta} debe ser un número entero igual o mayor a cero.`;
    } else if (Number(valor) > MAX_STOCK) {
      errores[campo] = `El ${etiqueta} admite como máximo ${MAX_STOCK}.`;
    }
  };
  validarExistencia("stock_inicial", "stock inicial");
  validarExistencia("stock_minimo", "stock mínimo");

  return errores;
}


// Valida los datos necesarios para registrar un movimiento
export function validarMovimiento(
  formulario: FormularioMovimiento,
  stockActual: number | null,
): ErroresFormulario {
  const errores: ErroresFormulario = {};

  if (formulario.id_producto === null) {
    errores.id_producto = "Selecciona un producto.";
  }
  const cantidad = formulario.cantidad.trim();
  if (cantidad === "") {
    errores.cantidad = "El campo cantidad es obligatorio.";
  } else if (!PATRON_ENTERO.test(cantidad) || Number(cantidad) <= 0) {
    errores.cantidad = "La cantidad debe ser un número entero mayor a cero.";
  } else if (Number(cantidad) > MAX_CANTIDAD_INVENTARIO) {
    errores.cantidad = `La cantidad admite como máximo ${MAX_CANTIDAD_INVENTARIO}.`;
  } else if (
    formulario.tipo_movimiento === "Salida" &&
    stockActual !== null &&
    Number(cantidad) > stockActual
  ) {
    errores.cantidad = `La salida supera las existencias disponibles (stock actual: ${stockActual}).`;
  }
  if (formulario.observaciones.trim().length > MAX_OBSERVACIONES_INVENTARIO) {
    errores.observaciones = `Las observaciones admiten máximo ${MAX_OBSERVACIONES_INVENTARIO} caracteres.`;
  }

  return errores;
}


// Valida los datos necesarios para solicitar una reposición
export function validarReposicion(idProducto: number | null, cantidad: string): ErroresFormulario {
  const errores: ErroresFormulario = {};
  if (idProducto === null) {
    errores.id_producto = "Selecciona un producto.";
  }
  const valor = cantidad.trim();
  if (valor === "") {
    errores.cantidad = "El campo cantidad solicitada es obligatorio.";
  } else if (!PATRON_ENTERO.test(valor) || Number(valor) <= 0) {
    errores.cantidad = "La cantidad debe ser un número entero mayor a cero.";
  } else if (Number(valor) > MAX_CANTIDAD_INVENTARIO) {
    errores.cantidad = `La cantidad admite como máximo ${MAX_CANTIDAD_INVENTARIO}.`;
  }
  return errores;
}


// Comprueba si existen errores en el formulario
export function hayErrores(errores: ErroresFormulario): boolean {
  return Object.values(errores).some((mensaje) => mensaje !== "");
}