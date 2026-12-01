/** 1234.5 -> "$1,234.50" (formato manual; no depende de la configuración del teléfono) */

// Convierte un valor numerico al formato de moneda
export function formatoMoneda(valor: number): string {
  const [enteros, decimales] = Math.abs(valor).toFixed(2).split(".");
  const conComas = enteros.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${valor < 0 ? "-" : ""}$${conComas}.${decimales}`;
}

/** "5512345601" -> "55 1234 5601" (si no tiene 10 dígitos se deja igual) */

// Da formato a un numero de telefono de 10 digitos
export function formatoTelefono(telefono: string): string {
  return /^\d{10}$/.test(telefono)
    ? `${telefono.slice(0, 2)} ${telefono.slice(2, 6)} ${telefono.slice(6)}`
    : telefono;
}