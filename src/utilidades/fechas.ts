// Formatos manuales en español, no dependen de la configuración regional del teléfono
const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];


// Convierte un número a dos dígitos
const dosDigitos = (numero: number) => String(numero).padStart(2, "0");


/** Date -> "AAAA-MM-DD" usando la hora local del teléfono */
export function aFechaISO(fecha: Date): string {
  return `${fecha.getFullYear()}-${dosDigitos(fecha.getMonth() + 1)}-${dosDigitos(fecha.getDate())}`;
}


// Obtiene la fecha actual en formato ISO
export function hoyISO(): string {
  return aFechaISO(new Date());
}


/** "AAAA-MM-DD" -> Date a medianoche local */
export function deFechaISO(iso: string): Date {
  const [anio, mes, dia] = iso.split("-").map(Number);
  return new Date(anio, mes - 1, dia);
}


/** "2026-11-17" -> "martes 17 de noviembre de 2026" */
export function formatoFechaLarga(iso: string): string {
  const fecha = deFechaISO(iso);
  return `${DIAS[fecha.getDay()]} ${fecha.getDate()} de ${MESES[fecha.getMonth()]} de ${fecha.getFullYear()}`;
}


/** "2026-11-17" -> "17/11/2026" */
export function formatoFechaCorta(iso: string): string {
  const [anio, mes, dia] = iso.split("-");
  return `${dia}/${mes}/${anio}`;
}


/** "2026-11-17T09:30:00" -> "17/11/2026 09:30" */
export function formatoFechaHora(isoFechaHora: string): string {
  const [fecha, hora = ""] = isoFechaHora.split("T");
  return `${formatoFechaCorta(fecha)} ${hora.slice(0, 5)}`.trim();
}


/** Date -> "HH:MM" (24 horas) */
export function aHora(fecha: Date): string {
  return `${dosDigitos(fecha.getHours())}:${dosDigitos(fecha.getMinutes())}`;
}


/** "HH:MM" -> Date de hoy con esa hora (para el selector de hora) */
export function deHora(hora: string): Date {
  const [horas, minutos] = hora.split(":").map(Number);
  const fecha = new Date();
  fecha.setHours(horas, minutos, 0, 0);
  return fecha;
}


// Obtiene el nombre del mes indicado
export function nombreMes(mes: number): string {
  const nombre = MESES[mes];
  return nombre.charAt(0).toUpperCase() + nombre.slice(1);
}


// Comprueba si una fecha ya pasó
export function esFechaPasada(iso: string): boolean {
  return iso < hoyISO();
}


/** true si la fecha es hoy y la hora ya pasó */
export function esHoraPasada(fechaIso: string, hora: string): boolean {
  return fechaIso === hoyISO() && hora <= aHora(new Date());
}