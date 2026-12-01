import type { FormularioCita } from "@/tipos/citas";
import type { FormularioClienta } from "@/tipos/clientas";
import type { RenglonFormulario } from "@/tipos/cotizaciones";
import type { FormularioMovimiento, FormularioProducto } from "@/tipos/inventario";
import type { FormularioUsuario } from "@/tipos/usuarios";

import { esFechaPasada, esHoraPasada } from "./fechas";

// Mismas reglas que el backend: se validan aquí para avisar antes de enviar,
// y el servidor las vuelve a validar siempre.

// Define el formato valido para el correo
const PATRON_CORREO = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// Define los limites permitidos en los formularios
export const MAX_OBSERVACIONES = 500;
export const MAX_MOTIVO = 300;
export const MAX_CANTIDAD = 999;
export const MAX_STOCK = 1000000;
export const MAX_CANTIDAD_INVENTARIO = 100000;
export const MAX_OBSERVACIONES_INVENTARIO = 300;

// Define los formatos validos para numeros e importes
const PATRON_ENTERO = /^\d+$/;
const PATRON_IMPORTE = /^\d+(\.\d{1,2})?$/;

// Guarda los errores encontrados en un formulario
export type ErroresFormulario = Record<string, string>;

// Comprueba si el correo tiene un formato valido
export function esCorreoValido(correo: string): boolean {
  return PATRON_CORREO.test(correo.trim());
}

// Valida los datos del inicio de sesion
export function validarLogin(correo: string, contrasena: string): ErroresFormulario {
  const errores: ErroresFormulario = {};

  // Valida el correo
  if (correo.trim() === "") {
    errores.correo = "El campo correo electrónico es obligatorio.";
  } else if (!esCorreoValido(correo)) {
    errores.correo = "El correo electrónico no tiene un formato válido.";
  }

  // Valida la contrasena
  if (contrasena === "") {
    errores.contrasena = "El campo contraseña es obligatorio.";
  }

  return errores;
}

/** ENT-02 / ENT-03 (más la estilista asignada). Las claves coinciden con los campos que devuelve el backend. */

// Valida los datos necesarios para una cita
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

/** ENT-05 / ENT-06: al menos un servicio y cantidades mayores a cero. */

// Valida los datos necesarios para una cotizacion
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

/** Historial: la fecha final no puede ser anterior a la inicial. */

// Comprueba que el rango de fechas sea valido
export function validarRangoFechas(inicio: string | null, fin: string | null): ErroresFormulario {
  if (inicio && fin && inicio > fin) {
    return { fecha_fin: "La fecha final no puede ser anterior a la fecha inicial." };
  }
  return {};
}

/** ALG-08: nombre, proveedor, precio válido y existencias no negativas. */

// Valida los datos de un producto
export function validarProducto(formulario: FormularioProducto): ErroresFormulario {
  const errores: ErroresFormulario = {};

  // Valida el nombre del producto
  if (formulario.nombre.trim() === "") {
    errores.nombre = "El campo nombre del producto es obligatorio.";
  } else if (formulario.nombre.trim().length > 100) {
    errores.nombre = "El nombre admite máximo 100 caracteres.";
  }

  // Valida el proveedor
  if (formulario.id_proveedor === null) {
    errores.id_proveedor = "Selecciona un proveedor.";
  }

  // Valida el precio
  const precio = formulario.precio.trim();
  if (precio === "") {
    errores.precio = "El campo precio es obligatorio.";
  } else if (!PATRON_IMPORTE.test(precio)) {
    errores.precio = "Escribe un precio válido, con máximo dos decimales (ejemplo: 185.50).";
  } else if (Number(precio) <= 0) {
    errores.precio = "El precio debe ser mayor a cero.";
  }

  // Valida las existencias del producto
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

/** ALG-09: cantidad mayor a cero y sin dejar existencias negativas. */

// Valida los movimientos del inventario
export function validarMovimiento(
  formulario: FormularioMovimiento,
  stockActual: number | null,
): ErroresFormulario {
  const errores: ErroresFormulario = {};

  // Valida que se seleccione un producto
  if (formulario.id_producto === null) {
    errores.id_producto = "Selecciona un producto.";
  }

  // Valida la cantidad del movimiento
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

  // Valida el limite de las observaciones
  if (formulario.observaciones.trim().length > MAX_OBSERVACIONES_INVENTARIO) {
    errores.observaciones = `Las observaciones admiten máximo ${MAX_OBSERVACIONES_INVENTARIO} caracteres.`;
  }

  return errores;
}

/** Solicitud de reposición: producto y cantidad mayor a cero. */

// Valida los datos para solicitar una reposicion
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

/** Teléfono: se aceptan espacios, guiones y paréntesis; deben quedar 10 dígitos. */

// Elimina espacios guiones y parentesis del telefono
export function limpiarTelefono(telefono: string): string {
  return telefono.replace(/[\s\-()]/g, "");
}

// Valida los datos de una clienta
export function validarClienta(formulario: FormularioClienta): ErroresFormulario {
  const errores: ErroresFormulario = {};

  // Valida el nombre
  const nombre = formulario.nombre.trim();
  if (nombre === "") {
    errores.nombre = "El campo nombre es obligatorio.";
  } else if (nombre.length > 100) {
    errores.nombre = "El nombre admite máximo 100 caracteres.";
  }

  // Valida el telefono
  const telefono = limpiarTelefono(formulario.telefono);
  if (telefono === "") {
    errores.telefono = "El campo teléfono es obligatorio.";
  } else if (!/^\d{10}$/.test(telefono)) {
    errores.telefono = "El teléfono debe tener 10 dígitos.";
  }

  // Valida el limite de las observaciones
  if (formulario.observaciones.trim().length > MAX_OBSERVACIONES) {
    errores.observaciones = `Las observaciones admiten máximo ${MAX_OBSERVACIONES} caracteres.`;
  }

  return errores;
}

// Define la cantidad minima de caracteres de la contrasena
export const MIN_CONTRASENA = 8;

/** Al registrar la contraseña es obligatoria; al modificar solo se valida si se escribió una. */

// Valida los datos de un usuario
export function validarUsuario(formulario: FormularioUsuario, esNuevo: boolean): ErroresFormulario {
  const errores: ErroresFormulario = {};

  // Valida los campos de texto obligatorios
  const textoObligatorio = (campo: "nombre" | "apellido", etiqueta: string) => {
    const valor = formulario[campo].trim();
    if (valor === "") {
      errores[campo] = `El campo ${etiqueta} es obligatorio.`;
    } else if (valor.length > 100) {
      errores[campo] = `El ${etiqueta} admite máximo 100 caracteres.`;
    }
  };
  textoObligatorio("nombre", "nombre");
  textoObligatorio("apellido", "apellido");

  // Valida el correo
  if (formulario.correo.trim() === "") {
    errores.correo = "El campo correo electrónico es obligatorio.";
  } else if (!esCorreoValido(formulario.correo)) {
    errores.correo = "El correo electrónico no tiene un formato válido.";
  }

  // Valida que se seleccione un rol
  if (formulario.id_rol === null) {
    errores.id_rol = "Selecciona un rol.";
  }

  // Valida la contrasena
  const contrasena = formulario.contrasena;
  if (esNuevo || contrasena !== "") {
    if (contrasena === "") {
      errores.contrasena = "El campo contraseña es obligatorio.";
    } else if (contrasena.length < MIN_CONTRASENA) {
      errores.contrasena = `La contraseña debe tener al menos ${MIN_CONTRASENA} caracteres.`;
    } else if (contrasena.length > 128) {
      errores.contrasena = "La contraseña admite máximo 128 caracteres.";
    } else if (!/[A-Za-zÁÉÍÓÚÑáéíóúñ]/.test(contrasena) || !/\d/.test(contrasena)) {
      errores.contrasena = "La contraseña debe incluir al menos una letra y un número.";
    }

    // Comprueba que las contrasenas coincidan
    if (formulario.confirmar !== contrasena) {
      errores.confirmar = "Las contraseñas no coinciden.";
    }
  }

  return errores;
}

// Comprueba si existen errores en el formulario
export function hayErrores(errores: ErroresFormulario): boolean {
  return Object.values(errores).some((mensaje) => mensaje !== "");
}