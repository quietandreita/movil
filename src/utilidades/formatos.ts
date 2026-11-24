/** 1234.5 -> "$1,234.50" (formato manual; no depende de la configuración del teléfono) */
export function formatoMoneda(valor: number): string {
  const [enteros, decimales] = Math.abs(valor).toFixed(2).split(".");
  const conComas = enteros.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${valor < 0 ? "-" : ""}$${conComas}.${decimales}`;
}
